use rusqlite::{Connection, ErrorCode, OptionalExtension, Row, params};

use super::required;
use crate::error::{Error, Result};
use crate::models::{Tag, TagInput};

const DEFAULT_COLOR: &str = "#64748b";

fn from_row(row: &Row) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: row.get(0)?,
        name: row.get(1)?,
        color: row.get(2)?,
    })
}

pub fn list(conn: &Connection) -> Result<Vec<Tag>> {
    let mut stmt = conn.prepare("SELECT id, name, color FROM tags ORDER BY name COLLATE NOCASE")?;
    let rows = stmt.query_map([], from_row)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn get(conn: &Connection, id: i64) -> Result<Tag> {
    conn.query_row(
        "SELECT id, name, color FROM tags WHERE id = ?1",
        [id],
        from_row,
    )
    .optional()?
    .ok_or(Error::NotFound)
}

pub fn create(conn: &Connection, input: &TagInput) -> Result<Tag> {
    let name = required(&input.name, "nome da tag")?;
    let color = input.color.as_deref().unwrap_or(DEFAULT_COLOR);
    match conn.execute(
        "INSERT INTO tags (name, color) VALUES (?1, ?2)",
        params![name, color],
    ) {
        Err(rusqlite::Error::SqliteFailure(e, _)) if e.code == ErrorCode::ConstraintViolation => {
            Err(Error::Validation(format!("a tag \"{name}\" já existe")))
        }
        other => {
            other?;
            get(conn, conn.last_insert_rowid())
        }
    }
}

pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    if conn.execute("DELETE FROM tags WHERE id = ?1", [id])? == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    fn input(name: &str) -> TagInput {
        TagInput {
            name: name.into(),
            color: None,
        }
    }

    #[test]
    fn cria_e_lista_em_ordem_alfabetica() {
        let conn = open_in_memory().unwrap();
        create(&conn, &input("urgente")).unwrap();
        create(&conn, &input("Casa")).unwrap();
        let names: Vec<_> = list(&conn).unwrap().into_iter().map(|t| t.name).collect();
        assert_eq!(names, ["Casa", "urgente"]);
    }

    #[test]
    fn nome_duplicado_ignorando_maiusculas_e_rejeitado() {
        let conn = open_in_memory().unwrap();
        create(&conn, &input("Casa")).unwrap();
        assert!(matches!(
            create(&conn, &input("casa")),
            Err(Error::Validation(_))
        ));
    }

    #[test]
    fn exclui() {
        let conn = open_in_memory().unwrap();
        let t = create(&conn, &input("x")).unwrap();
        delete(&conn, t.id).unwrap();
        assert!(list(&conn).unwrap().is_empty());
        assert!(matches!(delete(&conn, t.id), Err(Error::NotFound)));
    }
}
