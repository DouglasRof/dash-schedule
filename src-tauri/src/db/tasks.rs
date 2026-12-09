use std::collections::HashMap;

use rusqlite::{Connection, OptionalExtension, Row, params};

use super::{checklist, required};
use crate::error::{Error, Result};
use crate::models::{ChecklistItem, Task, TaskInput};

pub(crate) const COLUMNS: &str = "id, project_id, title, description, priority, due_date, \
                                  completed_at, created_at, updated_at, routine_id";
const NOW: &str = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

fn from_row(row: &Row) -> rusqlite::Result<Task> {
    Ok(Task {
        id: row.get(0)?,
        project_id: row.get(1)?,
        title: row.get(2)?,
        description: row.get(3)?,
        priority: row.get(4)?,
        due_date: row.get(5)?,
        completed_at: row.get(6)?,
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
        checklist: Vec::new(),
        tag_ids: Vec::new(),
        routine_id: row.get(9)?,
    })
}

/// Todas as tarefas, com checklist e tags. A filtragem por visão
/// (Hoje, Próximas…) é feita no frontend.
pub fn list(conn: &Connection) -> Result<Vec<Task>> {
    let mut stmt = conn.prepare(&format!("SELECT {COLUMNS} FROM tasks ORDER BY id"))?;
    let mut tasks: Vec<Task> = stmt
        .query_map([], from_row)?
        .collect::<rusqlite::Result<_>>()?;

    let mut items: HashMap<i64, Vec<ChecklistItem>> = HashMap::new();
    let mut stmt = conn.prepare(&format!(
        "SELECT {} FROM checklist_items ORDER BY task_id, position, id",
        checklist::COLUMNS
    ))?;
    for item in stmt.query_map([], checklist::from_row)? {
        let item = item?;
        items.entry(item.task_id).or_default().push(item);
    }

    let mut tags: HashMap<i64, Vec<i64>> = HashMap::new();
    let mut stmt = conn.prepare("SELECT task_id, tag_id FROM task_tags ORDER BY tag_id")?;
    for pair in stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)))? {
        let (task_id, tag_id) = pair?;
        tags.entry(task_id).or_default().push(tag_id);
    }

    for task in &mut tasks {
        task.checklist = items.remove(&task.id).unwrap_or_default();
        task.tag_ids = tags.remove(&task.id).unwrap_or_default();
    }
    Ok(tasks)
}

pub fn get(conn: &Connection, id: i64) -> Result<Task> {
    let mut task = conn
        .query_row(
            &format!("SELECT {COLUMNS} FROM tasks WHERE id = ?1"),
            [id],
            from_row,
        )
        .optional()?
        .ok_or(Error::NotFound)?;

    let mut stmt = conn.prepare(&format!(
        "SELECT {} FROM checklist_items WHERE task_id = ?1 ORDER BY position, id",
        checklist::COLUMNS
    ))?;
    task.checklist = stmt
        .query_map([id], checklist::from_row)?
        .collect::<rusqlite::Result<_>>()?;

    let mut stmt =
        conn.prepare("SELECT tag_id FROM task_tags WHERE task_id = ?1 ORDER BY tag_id")?;
    task.tag_ids = stmt
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    Ok(task)
}

pub fn create(conn: &Connection, input: &TaskInput) -> Result<Task> {
    let input = validate(input)?;
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "INSERT INTO tasks (project_id, title, description, priority, due_date)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            input.project_id,
            input.title,
            input.description,
            input.priority,
            input.due_date
        ],
    )?;
    let id = tx.last_insert_rowid();
    set_tags(&tx, id, &input.tag_ids)?;
    tx.commit()?;
    get(conn, id)
}

pub fn update(conn: &Connection, id: i64, input: &TaskInput) -> Result<Task> {
    let input = validate(input)?;
    let tx = conn.unchecked_transaction()?;
    let changed = tx.execute(
        &format!(
            "UPDATE tasks SET project_id = ?1, title = ?2, description = ?3, priority = ?4,
                              due_date = ?5, updated_at = {NOW}
             WHERE id = ?6"
        ),
        params![
            input.project_id,
            input.title,
            input.description,
            input.priority,
            input.due_date,
            id
        ],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    set_tags(&tx, id, &input.tag_ids)?;
    tx.commit()?;
    get(conn, id)
}

/// Marca ou desmarca a tarefa como concluída.
pub fn set_completed(conn: &Connection, id: i64, completed: bool) -> Result<Task> {
    let changed = conn.execute(
        &format!(
            "UPDATE tasks
             SET completed_at = CASE WHEN ?1 THEN COALESCE(completed_at, {NOW}) END,
                 updated_at = {NOW}
             WHERE id = ?2"
        ),
        params![completed, id],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let tx = conn.unchecked_transaction()?;
    // Excluir a tarefa de um dia da rotina: lembra para não recriar nesse dia
    tx.execute(
        "INSERT OR IGNORE INTO routine_skips (routine_id, date)
         SELECT routine_id, due_date FROM tasks
         WHERE id = ?1 AND routine_id IS NOT NULL AND due_date IS NOT NULL",
        [id],
    )?;
    if tx.execute("DELETE FROM tasks WHERE id = ?1", [id])? == 0 {
        return Err(Error::NotFound);
    }
    tx.commit()?;
    Ok(())
}

pub(crate) fn set_tags(conn: &Connection, task_id: i64, tag_ids: &[i64]) -> Result<()> {
    conn.execute("DELETE FROM task_tags WHERE task_id = ?1", [task_id])?;
    let mut stmt =
        conn.prepare("INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?1, ?2)")?;
    for tag_id in tag_ids {
        stmt.execute(params![task_id, tag_id])?;
    }
    Ok(())
}

pub(crate) fn validate(input: &TaskInput) -> Result<TaskInput> {
    let title = required(&input.title, "título da tarefa")?;
    if input.priority > 3 {
        return Err(Error::Validation("prioridade deve ser de 0 a 3".into()));
    }
    let due_date = match input.due_date.as_deref().map(str::trim) {
        None | Some("") => None,
        Some(d) if is_iso_date(d) => Some(d.to_string()),
        Some(d) => {
            return Err(Error::Validation(format!(
                "data inválida: \"{d}\" (use AAAA-MM-DD)"
            )));
        }
    };
    Ok(TaskInput {
        title,
        description: input.description.trim().to_string(),
        priority: input.priority,
        due_date,
        project_id: input.project_id,
        tag_ids: input.tag_ids.clone(),
    })
}

/// Valida `YYYY-MM-DD` (formato e faixas de mês/dia).
pub(crate) fn is_iso_date(s: &str) -> bool {
    let parts: Vec<&str> = s.split('-').collect();
    let [y, m, d] = parts.as_slice() else {
        return false;
    };
    if y.len() != 4 || m.len() != 2 || d.len() != 2 {
        return false;
    }
    let (Ok(y), Ok(m), Ok(d)) = (y.parse::<u32>(), m.parse::<u32>(), d.parse::<u32>()) else {
        return false;
    };
    let leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;
    let days_in_month = match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if leap => 29,
        2 => 28,
        _ => return false,
    };
    (1..=days_in_month).contains(&d)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{open_in_memory, projects, tags};
    use crate::models::{ProjectInput, TagInput};

    fn input(title: &str) -> TaskInput {
        TaskInput {
            title: title.into(),
            ..Default::default()
        }
    }

    #[test]
    fn cria_com_todos_os_campos() {
        let conn = open_in_memory().unwrap();
        let project = projects::create(
            &conn,
            &ProjectInput {
                name: "Casa".into(),
                color: None,
                archived: false,
            },
        )
        .unwrap();
        let tag = tags::create(
            &conn,
            &TagInput {
                name: "urgente".into(),
                color: None,
            },
        )
        .unwrap();

        let task = create(
            &conn,
            &TaskInput {
                title: "  Pagar contas ".into(),
                description: "luz e água".into(),
                priority: 3,
                due_date: Some("2026-12-10".into()),
                project_id: Some(project.id),
                tag_ids: vec![tag.id, tag.id],
            },
        )
        .unwrap();

        assert_eq!(task.title, "Pagar contas");
        assert_eq!(task.priority, 3);
        assert_eq!(task.due_date.as_deref(), Some("2026-12-10"));
        assert_eq!(task.project_id, Some(project.id));
        assert_eq!(task.tag_ids, [tag.id]);
        assert_eq!(task.completed_at, None);
    }

    #[test]
    fn atualiza_e_troca_tags() {
        let conn = open_in_memory().unwrap();
        let a = tags::create(
            &conn,
            &TagInput {
                name: "a".into(),
                color: None,
            },
        )
        .unwrap();
        let b = tags::create(
            &conn,
            &TagInput {
                name: "b".into(),
                color: None,
            },
        )
        .unwrap();
        let task = create(
            &conn,
            &TaskInput {
                tag_ids: vec![a.id],
                ..input("Ler")
            },
        )
        .unwrap();

        let updated = update(
            &conn,
            task.id,
            &TaskInput {
                title: "Ler livro".into(),
                due_date: Some("".into()),
                tag_ids: vec![b.id],
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(updated.title, "Ler livro");
        assert_eq!(updated.due_date, None);
        assert_eq!(updated.tag_ids, [b.id]);
    }

    #[test]
    fn conclui_e_reabre() {
        let conn = open_in_memory().unwrap();
        let task = create(&conn, &input("Correr")).unwrap();

        let done = set_completed(&conn, task.id, true).unwrap();
        let completed_at = done.completed_at.clone().expect("deveria estar concluída");

        // concluir de novo mantém a data original
        let again = set_completed(&conn, task.id, true).unwrap();
        assert_eq!(again.completed_at.as_deref(), Some(completed_at.as_str()));

        let reopened = set_completed(&conn, task.id, false).unwrap();
        assert_eq!(reopened.completed_at, None);
    }

    #[test]
    fn lista_com_checklist_e_tags() {
        let conn = open_in_memory().unwrap();
        let tag = tags::create(
            &conn,
            &TagInput {
                name: "x".into(),
                color: None,
            },
        )
        .unwrap();
        let t1 = create(&conn, &input("Um")).unwrap();
        let t2 = create(
            &conn,
            &TaskInput {
                tag_ids: vec![tag.id],
                ..input("Dois")
            },
        )
        .unwrap();
        checklist::add(&conn, t1.id, "item").unwrap();

        let all = list(&conn).unwrap();
        assert_eq!(all.len(), 2);
        assert_eq!(all[0].checklist.len(), 1);
        assert!(all[0].tag_ids.is_empty());
        assert_eq!(all[1].id, t2.id);
        assert_eq!(all[1].tag_ids, [tag.id]);
    }

    #[test]
    fn valida_entrada() {
        let conn = open_in_memory().unwrap();
        assert!(matches!(
            create(&conn, &input(" ")),
            Err(Error::Validation(_))
        ));
        assert!(matches!(
            create(
                &conn,
                &TaskInput {
                    priority: 4,
                    ..input("x")
                }
            ),
            Err(Error::Validation(_))
        ));
        for bad in ["2026-02-30", "2026-13-01", "26-01-01", "amanhã"] {
            let r = create(
                &conn,
                &TaskInput {
                    due_date: Some(bad.into()),
                    ..input("x")
                },
            );
            assert!(
                matches!(r, Err(Error::Validation(_))),
                "{bad} deveria ser inválida"
            );
        }
        assert!(is_iso_date("2028-02-29"));
        assert!(!is_iso_date("2026-02-29"));
    }

    #[test]
    fn operacoes_em_tarefa_inexistente() {
        let conn = open_in_memory().unwrap();
        assert!(matches!(get(&conn, 1), Err(Error::NotFound)));
        assert!(matches!(
            update(&conn, 1, &input("x")),
            Err(Error::NotFound)
        ));
        assert!(matches!(
            set_completed(&conn, 1, true),
            Err(Error::NotFound)
        ));
        assert!(matches!(delete(&conn, 1), Err(Error::NotFound)));
    }
}
