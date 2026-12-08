use rusqlite::{Connection, OptionalExtension, Row, params};

use super::required;
use crate::error::{Error, Result};
use crate::models::{ChecklistItem, ChecklistItemPatch};

pub(crate) const COLUMNS: &str = "id, task_id, title, done, position";

pub(crate) fn from_row(row: &Row) -> rusqlite::Result<ChecklistItem> {
    Ok(ChecklistItem {
        id: row.get(0)?,
        task_id: row.get(1)?,
        title: row.get(2)?,
        done: row.get(3)?,
        position: row.get(4)?,
    })
}

pub fn get(conn: &Connection, id: i64) -> Result<ChecklistItem> {
    conn.query_row(
        &format!("SELECT {COLUMNS} FROM checklist_items WHERE id = ?1"),
        [id],
        from_row,
    )
    .optional()?
    .ok_or(Error::NotFound)
}

/// Adiciona um item no fim do checklist da tarefa.
pub fn add(conn: &Connection, task_id: i64, title: &str) -> Result<ChecklistItem> {
    let title = required(title, "texto do item")?;
    let task_exists: bool = conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM tasks WHERE id = ?1)",
        [task_id],
        |r| r.get(0),
    )?;
    if !task_exists {
        return Err(Error::NotFound);
    }
    conn.execute(
        "INSERT INTO checklist_items (task_id, title, position)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(position), -1) + 1
                          FROM checklist_items WHERE task_id = ?1))",
        params![task_id, title],
    )?;
    touch_task(conn, task_id)?;
    get(conn, conn.last_insert_rowid())
}

pub fn update(conn: &Connection, id: i64, patch: &ChecklistItemPatch) -> Result<ChecklistItem> {
    let mut item = get(conn, id)?;
    if let Some(title) = &patch.title {
        item.title = required(title, "texto do item")?;
    }
    if let Some(done) = patch.done {
        item.done = done;
    }
    conn.execute(
        "UPDATE checklist_items SET title = ?1, done = ?2 WHERE id = ?3",
        params![item.title, item.done, id],
    )?;
    touch_task(conn, item.task_id)?;
    Ok(item)
}

pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let item = get(conn, id)?;
    conn.execute("DELETE FROM checklist_items WHERE id = ?1", [id])?;
    touch_task(conn, item.task_id)?;
    Ok(())
}

fn touch_task(conn: &Connection, task_id: i64) -> Result<()> {
    conn.execute(
        "UPDATE tasks SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?1",
        [task_id],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{open_in_memory, tasks};
    use crate::models::TaskInput;

    fn setup() -> (Connection, i64) {
        let conn = open_in_memory().unwrap();
        let task = tasks::create(
            &conn,
            &TaskInput {
                title: "Mudança".into(),
                ..Default::default()
            },
        )
        .unwrap();
        (conn, task.id)
    }

    #[test]
    fn adiciona_itens_em_ordem() {
        let (conn, task_id) = setup();
        add(&conn, task_id, "Caixas").unwrap();
        add(&conn, task_id, "Fita").unwrap();
        let task = tasks::get(&conn, task_id).unwrap();
        let items: Vec<_> = task
            .checklist
            .iter()
            .map(|i| (i.title.as_str(), i.position))
            .collect();
        assert_eq!(items, [("Caixas", 0), ("Fita", 1)]);
    }

    #[test]
    fn marca_renomeia_e_exclui() {
        let (conn, task_id) = setup();
        let item = add(&conn, task_id, "Caixas").unwrap();

        let done = update(
            &conn,
            item.id,
            &ChecklistItemPatch {
                done: Some(true),
                ..Default::default()
            },
        )
        .unwrap();
        assert!(done.done);
        assert_eq!(done.title, "Caixas");

        let renamed = update(
            &conn,
            item.id,
            &ChecklistItemPatch {
                title: Some("Caixas grandes".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(
            (renamed.title.as_str(), renamed.done),
            ("Caixas grandes", true)
        );

        delete(&conn, item.id).unwrap();
        assert!(tasks::get(&conn, task_id).unwrap().checklist.is_empty());
    }

    #[test]
    fn tarefa_inexistente_retorna_not_found() {
        let (conn, _) = setup();
        assert!(matches!(add(&conn, 999, "x"), Err(Error::NotFound)));
    }

    #[test]
    fn excluir_tarefa_remove_o_checklist() {
        let (conn, task_id) = setup();
        let item = add(&conn, task_id, "Caixas").unwrap();
        tasks::delete(&conn, task_id).unwrap();
        assert!(matches!(get(&conn, item.id), Err(Error::NotFound)));
    }
}
