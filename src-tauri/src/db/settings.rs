//! Configurações do app: chave → valor em JSON (tema, opacidade da ilha…).

use std::collections::HashMap;

use rusqlite::{Connection, OptionalExtension, params};
use serde_json::Value;

use crate::error::{Error, Result};

fn valid_key(key: &str) -> bool {
    !key.is_empty() && key.len() <= 64 && key.chars().all(|c| c.is_ascii_alphanumeric())
}

pub fn get_all(conn: &Connection) -> Result<HashMap<String, Value>> {
    let mut stmt = conn.prepare("SELECT key, value FROM settings")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
    let mut all = HashMap::new();
    for row in rows {
        let (key, raw) = row?;
        // Valor corrompido é ignorado: o app usa o padrão
        if let Ok(value) = serde_json::from_str(&raw) {
            all.insert(key, value);
        }
    }
    Ok(all)
}

pub fn get(conn: &Connection, key: &str) -> Result<Option<Value>> {
    let raw: Option<String> = conn
        .query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| {
            r.get(0)
        })
        .optional()?;
    Ok(raw.and_then(|r| serde_json::from_str(&r).ok()))
}

pub fn set(conn: &Connection, key: &str, value: &Value) -> Result<()> {
    if !valid_key(key) {
        return Err(Error::Validation(format!(
            "chave de configuração inválida: \"{key}\""
        )));
    }
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value.to_string()],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;
    use serde_json::json;

    #[test]
    fn grava_le_e_substitui() {
        let conn = open_in_memory().unwrap();
        assert!(get_all(&conn).unwrap().is_empty());
        set(&conn, "theme", &json!("dark")).unwrap();
        set(&conn, "islandOpacity", &json!(0.8)).unwrap();
        set(&conn, "theme", &json!("light")).unwrap();
        assert_eq!(get(&conn, "theme").unwrap(), Some(json!("light")));
        assert_eq!(get_all(&conn).unwrap().len(), 2);
        assert_eq!(get(&conn, "nada").unwrap(), None);
        assert!(set(&conn, "chave inválida", &json!(1)).is_err());
    }
}
