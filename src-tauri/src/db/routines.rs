//! Rotinas: tarefas que se repetem em certos dias da semana.
//!
//! Cada dia de uma rotina vira uma tarefa normal (com `routine_id`), criada por
//! [`materialize`] quando o app abre ou vira o dia. Assim conclusão, checklist,
//! estatísticas etc. funcionam igual às outras tarefas. Dias em que o app não
//! foi aberto não são criados depois (não acumula atrasadas).

use rusqlite::{Connection, OptionalExtension, Row, params};

use super::{required, tasks};
use crate::error::{Error, Result};
use crate::models::{Routine, RoutineInput};

const COLUMNS: &str = "id, title, description, priority, project_id, weekdays, active, created_at";

fn from_row(row: &Row) -> rusqlite::Result<Routine> {
    Ok(Routine {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        priority: row.get(3)?,
        project_id: row.get(4)?,
        weekdays: row.get(5)?,
        active: row.get(6)?,
        created_at: row.get(7)?,
        tag_ids: Vec::new(),
    })
}

/// Bit do dia da semana de uma data `YYYY-MM-DD`: 1 = segunda … 64 = domingo.
pub fn weekday_bit(date: &str) -> Result<u8> {
    if !tasks::is_iso_date(date) {
        return Err(Error::Validation(format!("data inválida: \"{date}\"")));
    }
    let mut y: i32 = date[0..4].parse().unwrap_or(0);
    let m: usize = date[5..7].parse().unwrap_or(1);
    let d: i32 = date[8..10].parse().unwrap_or(1);
    // Algoritmo de Sakamoto: 0 = domingo
    const T: [i32; 12] = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    if m < 3 {
        y -= 1;
    }
    let sunday_first = (y + y / 4 - y / 100 + y / 400 + T[m - 1] + d).rem_euclid(7);
    let monday_first = (sunday_first + 6) % 7;
    Ok(1 << monday_first)
}

pub fn list(conn: &Connection) -> Result<Vec<Routine>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {COLUMNS} FROM routines ORDER BY active DESC, title COLLATE NOCASE"
    ))?;
    let mut routines: Vec<Routine> = stmt
        .query_map([], from_row)?
        .collect::<rusqlite::Result<_>>()?;
    for routine in &mut routines {
        routine.tag_ids = tag_ids(conn, routine.id)?;
    }
    Ok(routines)
}

pub fn get(conn: &Connection, id: i64) -> Result<Routine> {
    let mut routine = conn
        .query_row(
            &format!("SELECT {COLUMNS} FROM routines WHERE id = ?1"),
            [id],
            from_row,
        )
        .optional()?
        .ok_or(Error::NotFound)?;
    routine.tag_ids = tag_ids(conn, id)?;
    Ok(routine)
}

pub fn create(conn: &Connection, input: &RoutineInput, today: &str) -> Result<Routine> {
    let tx = conn.unchecked_transaction()?;
    let id = insert(&tx, input, true)?;
    materialize(&tx, today)?;
    tx.commit()?;
    get(conn, id)
}

/// Insere a rotina sem gerar tarefas nem abrir transação (usado também pela importação).
pub(crate) fn insert(conn: &Connection, input: &RoutineInput, active: bool) -> Result<i64> {
    let input = validate(input)?;
    conn.execute(
        "INSERT INTO routines (title, description, priority, project_id, weekdays, active)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            input.title,
            input.description,
            input.priority,
            input.project_id,
            input.weekdays,
            active
        ],
    )?;
    let id = conn.last_insert_rowid();
    set_tags(conn, id, &input.tag_ids)?;
    Ok(id)
}

/// Atualiza a rotina e as tarefas dela ainda pendentes de hoje em diante.
pub fn update(conn: &Connection, id: i64, input: &RoutineInput, today: &str) -> Result<Routine> {
    let input = validate(input)?;
    weekday_bit(today)?;
    let tx = conn.unchecked_transaction()?;
    let changed = tx.execute(
        "UPDATE routines SET title = ?1, description = ?2, priority = ?3, project_id = ?4,
                             weekdays = ?5
         WHERE id = ?6",
        params![
            input.title,
            input.description,
            input.priority,
            input.project_id,
            input.weekdays,
            id
        ],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    set_tags(&tx, id, &input.tag_ids)?;

    for (task_id, date) in pending_instances(&tx, id, Some(today))? {
        if weekday_bit(&date)? & input.weekdays == 0 {
            // Esse dia saiu da rotina
            tx.execute("DELETE FROM tasks WHERE id = ?1", [task_id])?;
            continue;
        }
        tx.execute(
            "UPDATE tasks SET title = ?1, description = ?2, priority = ?3, project_id = ?4,
                              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?5",
            params![
                input.title,
                input.description,
                input.priority,
                input.project_id,
                task_id
            ],
        )?;
        tasks::set_tags(&tx, task_id, &input.tag_ids)?;
    }
    materialize(&tx, today)?;
    tx.commit()?;
    get(conn, id)
}

/// Pausa (remove as tarefas pendentes de hoje em diante) ou retoma a rotina.
pub fn set_active(conn: &Connection, id: i64, active: bool, today: &str) -> Result<Routine> {
    weekday_bit(today)?;
    let tx = conn.unchecked_transaction()?;
    if tx.execute(
        "UPDATE routines SET active = ?1 WHERE id = ?2",
        params![active, id],
    )? == 0
    {
        return Err(Error::NotFound);
    }
    if active {
        materialize(&tx, today)?;
    } else {
        delete_pending(&tx, id, Some(today))?;
    }
    tx.commit()?;
    get(conn, id)
}

/// Exclui a rotina e as tarefas dela não concluídas. As concluídas ficam no
/// histórico (como tarefas comuns), para as estatísticas.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let tx = conn.unchecked_transaction()?;
    delete_pending(&tx, id, None)?;
    if tx.execute("DELETE FROM routines WHERE id = ?1", [id])? == 0 {
        return Err(Error::NotFound);
    }
    tx.commit()?;
    Ok(())
}

/// Cria as tarefas de hoje das rotinas ativas que caem neste dia da semana.
/// Pode ser chamado várias vezes: não duplica. Retorna quantas foram criadas.
pub fn materialize(conn: &Connection, today: &str) -> Result<usize> {
    let bit = weekday_bit(today)?;
    let mut stmt = conn.prepare(&format!(
        "SELECT {COLUMNS} FROM routines r
         WHERE active = 1 AND (weekdays & ?1) != 0
           AND NOT EXISTS (SELECT 1 FROM routine_skips s WHERE s.routine_id = r.id AND s.date = ?2)"
    ))?;
    let due: Vec<Routine> = stmt
        .query_map(params![bit, today], from_row)?
        .collect::<rusqlite::Result<_>>()?;

    let mut created = 0;
    for routine in due {
        // O índice único (routine_id, due_date) impede duplicar, mesmo com as duas
        // janelas do app pedindo ao mesmo tempo
        let inserted = conn.execute(
            "INSERT OR IGNORE INTO tasks (project_id, title, description, priority, due_date, routine_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                routine.project_id,
                routine.title,
                routine.description,
                routine.priority,
                today,
                routine.id
            ],
        )?;
        if inserted == 1 {
            let task_id = conn.last_insert_rowid();
            tasks::set_tags(conn, task_id, &tag_ids(conn, routine.id)?)?;
            created += 1;
        }
    }
    Ok(created)
}

/// Tarefas não concluídas da rotina (de `from` em diante, ou todas).
fn pending_instances(
    conn: &Connection,
    routine_id: i64,
    from: Option<&str>,
) -> Result<Vec<(i64, String)>> {
    let mut stmt = conn.prepare(
        "SELECT id, due_date FROM tasks
         WHERE routine_id = ?1 AND completed_at IS NULL AND due_date IS NOT NULL
           AND (?2 IS NULL OR due_date >= ?2)",
    )?;
    let rows = stmt.query_map(params![routine_id, from], |r| Ok((r.get(0)?, r.get(1)?)))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

fn delete_pending(conn: &Connection, routine_id: i64, from: Option<&str>) -> Result<()> {
    conn.execute(
        "DELETE FROM tasks
         WHERE routine_id = ?1 AND completed_at IS NULL AND (?2 IS NULL OR due_date >= ?2)",
        params![routine_id, from],
    )?;
    Ok(())
}

fn tag_ids(conn: &Connection, routine_id: i64) -> Result<Vec<i64>> {
    let mut stmt =
        conn.prepare("SELECT tag_id FROM routine_tags WHERE routine_id = ?1 ORDER BY tag_id")?;
    let rows = stmt.query_map([routine_id], |r| r.get(0))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

fn set_tags(conn: &Connection, routine_id: i64, tag_ids: &[i64]) -> Result<()> {
    conn.execute(
        "DELETE FROM routine_tags WHERE routine_id = ?1",
        [routine_id],
    )?;
    let mut stmt =
        conn.prepare("INSERT OR IGNORE INTO routine_tags (routine_id, tag_id) VALUES (?1, ?2)")?;
    for tag_id in tag_ids {
        stmt.execute(params![routine_id, tag_id])?;
    }
    Ok(())
}

fn validate(input: &RoutineInput) -> Result<RoutineInput> {
    let title = required(&input.title, "título da rotina")?;
    if input.priority > 3 {
        return Err(Error::Validation("prioridade deve ser de 0 a 3".into()));
    }
    if input.weekdays == 0 || input.weekdays > 127 {
        return Err(Error::Validation(
            "escolha pelo menos um dia da semana".into(),
        ));
    }
    Ok(RoutineInput {
        title,
        description: input.description.trim().to_string(),
        ..input.clone()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{open_in_memory, tags};
    use crate::models::TagInput;

    // 2026-12-07 é segunda-feira
    const MON: &str = "2026-12-07";
    const TUE: &str = "2026-12-08";
    const SAT: &str = "2026-12-12";
    const WEEKDAYS: u8 = 0b0011111; // segunda a sexta

    fn input(title: &str, weekdays: u8) -> RoutineInput {
        RoutineInput {
            title: title.into(),
            weekdays,
            ..Default::default()
        }
    }

    fn instances(conn: &Connection, routine_id: i64) -> Vec<String> {
        tasks::list(conn)
            .unwrap()
            .into_iter()
            .filter(|t| t.routine_id == Some(routine_id))
            .map(|t| t.due_date.unwrap())
            .collect()
    }

    #[test]
    fn dia_da_semana() {
        assert_eq!(weekday_bit(MON).unwrap(), 1);
        assert_eq!(weekday_bit(TUE).unwrap(), 2);
        assert_eq!(weekday_bit(SAT).unwrap(), 32);
        assert_eq!(weekday_bit("2026-12-13").unwrap(), 64); // domingo
        assert_eq!(weekday_bit("2024-02-29").unwrap(), 8); // quinta
        assert_eq!(weekday_bit("2000-01-01").unwrap(), 32); // sábado
        assert!(weekday_bit("ontem").is_err());
    }

    #[test]
    fn criar_gera_a_tarefa_de_hoje_se_cair_no_dia() {
        let conn = open_in_memory().unwrap();
        let tag = tags::create(
            &conn,
            &TagInput {
                name: "saúde".into(),
                color: None,
            },
        )
        .unwrap();
        let water = create(
            &conn,
            &RoutineInput {
                tag_ids: vec![tag.id],
                priority: 2,
                ..input("Beber água", WEEKDAYS)
            },
            MON,
        )
        .unwrap();
        let weekend = create(&conn, &input("Faxina", 0b1100000), MON).unwrap();

        assert_eq!(instances(&conn, water.id), [MON]);
        assert!(instances(&conn, weekend.id).is_empty());
        let task = &tasks::list(&conn).unwrap()[0];
        assert_eq!((task.title.as_str(), task.priority), ("Beber água", 2));
        assert_eq!(task.tag_ids, [tag.id]);
    }

    #[test]
    fn materialize_nao_duplica_e_respeita_o_dia() {
        let conn = open_in_memory().unwrap();
        let r = create(&conn, &input("Ler e-mails", WEEKDAYS), MON).unwrap();
        assert_eq!(materialize(&conn, MON).unwrap(), 0);
        assert_eq!(materialize(&conn, TUE).unwrap(), 1);
        assert_eq!(materialize(&conn, SAT).unwrap(), 0);
        assert_eq!(instances(&conn, r.id), [MON, TUE]);
    }

    #[test]
    fn excluir_a_tarefa_do_dia_nao_recria() {
        let conn = open_in_memory().unwrap();
        let r = create(&conn, &input("Beber água", WEEKDAYS), MON).unwrap();
        let task_id = tasks::list(&conn).unwrap()[0].id;
        tasks::delete(&conn, task_id).unwrap();
        assert_eq!(materialize(&conn, MON).unwrap(), 0);
        assert!(instances(&conn, r.id).is_empty());
    }

    #[test]
    fn atualizar_propaga_para_pendentes_e_remove_dias_que_sairam() {
        let conn = open_in_memory().unwrap();
        let r = create(&conn, &input("Água", WEEKDAYS), MON).unwrap();
        materialize(&conn, TUE).unwrap();
        // segunda concluída: fica como está
        let monday = tasks::list(&conn).unwrap()[0].id;
        tasks::set_completed(&conn, monday, true).unwrap();

        // a partir de segunda, só às segundas: terça pendente sai
        let updated = update(&conn, r.id, &input("Beber água", 0b0000001), MON).unwrap();
        assert_eq!(updated.weekdays, 1);
        let all = tasks::list(&conn).unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].title, "Água"); // concluída não muda
    }

    #[test]
    fn pausar_remove_pendentes_e_retomar_recria() {
        let conn = open_in_memory().unwrap();
        let r = create(&conn, &input("Água", WEEKDAYS), MON).unwrap();
        let paused = set_active(&conn, r.id, false, MON).unwrap();
        assert!(!paused.active);
        assert!(instances(&conn, r.id).is_empty());
        assert_eq!(materialize(&conn, MON).unwrap(), 0);

        set_active(&conn, r.id, true, MON).unwrap();
        assert_eq!(instances(&conn, r.id), [MON]);
    }

    #[test]
    fn excluir_rotina_mantem_concluidas_no_historico() {
        let conn = open_in_memory().unwrap();
        let r = create(&conn, &input("Água", WEEKDAYS), MON).unwrap();
        materialize(&conn, TUE).unwrap();
        let monday = tasks::list(&conn).unwrap()[0].id;
        tasks::set_completed(&conn, monday, true).unwrap();

        delete(&conn, r.id).unwrap();
        let all = tasks::list(&conn).unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].id, monday);
        assert_eq!(all[0].routine_id, None);
        assert!(matches!(get(&conn, r.id), Err(Error::NotFound)));
    }

    #[test]
    fn valida_entrada() {
        let conn = open_in_memory().unwrap();
        assert!(matches!(
            create(&conn, &input(" ", 1), MON),
            Err(Error::Validation(_))
        ));
        assert!(matches!(
            create(&conn, &input("x", 0), MON),
            Err(Error::Validation(_))
        ));
        assert!(matches!(
            create(&conn, &input("x", 128), MON),
            Err(Error::Validation(_))
        ));
        assert!(matches!(
            create(&conn, &input("x", 1), "hoje"),
            Err(Error::Validation(_))
        ));
    }
}
