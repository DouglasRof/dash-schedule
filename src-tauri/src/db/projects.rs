use rusqlite::{Connection, OptionalExtension, Row, params};

use super::required;
use crate::error::{Error, Result};
use crate::models::{Project, ProjectInput};

const DEFAULT_COLOR: &str = "#6366f1";
const COLUMNS: &str = "id, name, color, archived, created_at";

fn from_row(row: &Row) -> rusqlite::Result<Project> {
    Ok(Project {
        id: row.get(0)?,
        name: row.get(1)?,
        color: row.get(2)?,
        archived: row.get(3)?,
        created_at: row.get(4)?,
    })
}

pub fn list(conn: &Connection) -> Result<Vec<Project>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {COLUMNS} FROM projects ORDER BY archived, name COLLATE NOCASE"
    ))?;
    let rows = stmt.query_map([], from_row)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn get(conn: &Connection, id: i64) -> Result<Project> {
    conn.query_row(
        &format!("SELECT {COLUMNS} FROM projects WHERE id = ?1"),
        [id],
        from_row,
    )
    .optional()?
    .ok_or(Error::NotFound)
}

pub fn create(conn: &Connection, input: &ProjectInput) -> Result<Project> {
    let name = required(&input.name, "nome do projeto")?;
    let color = input.color.as_deref().unwrap_or(DEFAULT_COLOR);
    conn.execute(
        "INSERT INTO projects (name, color, archived) VALUES (?1, ?2, ?3)",
        params![name, color, input.archived],
    )?;
    get(conn, conn.last_insert_rowid())
}

pub fn update(conn: &Connection, id: i64, input: &ProjectInput) -> Result<Project> {
    let name = required(&input.name, "nome do projeto")?;
    let color = input.color.as_deref().unwrap_or(DEFAULT_COLOR);
    let changed = conn.execute(
        "UPDATE projects SET name = ?1, color = ?2, archived = ?3 WHERE id = ?4",
        params![name, color, input.archived, id],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Exclui o projeto. As tarefas dele continuam existindo, sem projeto.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    if conn.execute("DELETE FROM projects WHERE id = ?1", [id])? == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{open_in_memory, tasks};
    use crate::models::TaskInput;

    fn input(name: &str) -> ProjectInput {
        ProjectInput {
            name: name.into(),
            color: None,
            archived: false,
        }
    }

    #[test]
    fn cria_lista_atualiza_e_exclui() {
        let conn = open_in_memory().unwrap();
        let p = create(&conn, &input("  Trabalho ")).unwrap();
        assert_eq!(p.name, "Trabalho");
        assert_eq!(p.color, DEFAULT_COLOR);

        create(&conn, &input("casa")).unwrap();
        let names: Vec<_> = list(&conn).unwrap().into_iter().map(|p| p.name).collect();
        assert_eq!(names, ["casa", "Trabalho"]);

        let updated = update(
            &conn,
            p.id,
            &ProjectInput {
                name: "Job".into(),
                color: Some("#ff0000".into()),
                archived: true,
            },
        )
        .unwrap();
        assert_eq!((updated.name.as_str(), updated.archived), ("Job", true));

        delete(&conn, p.id).unwrap();
        assert!(matches!(get(&conn, p.id), Err(Error::NotFound)));
    }

    #[test]
    fn nome_vazio_e_rejeitado() {
        let conn = open_in_memory().unwrap();
        assert!(matches!(
            create(&conn, &input("   ")),
            Err(Error::Validation(_))
        ));
    }

    #[test]
    fn excluir_projeto_mantem_as_tarefas() {
        let conn = open_in_memory().unwrap();
        let p = create(&conn, &input("Temp")).unwrap();
        let t = tasks::create(
            &conn,
            &TaskInput {
                title: "Tarefa".into(),
                project_id: Some(p.id),
                ..Default::default()
            },
        )
        .unwrap();
        delete(&conn, p.id).unwrap();
        assert_eq!(tasks::get(&conn, t.id).unwrap().project_id, None);
    }
}
