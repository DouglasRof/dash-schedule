//! Acesso ao SQLite: abertura, migrações e repositórios por entidade.

pub mod checklist;
pub mod health;
pub mod import;
pub mod projects;
pub mod routines;
pub mod settings;
pub mod tags;
pub mod tasks;

use std::path::Path;

use rusqlite::Connection;

use crate::error::{Error, Result};

/// Migrações em ordem. A posição na lista (1, 2, …) é a versão do schema,
/// guardada em `PRAGMA user_version`. Nunca edite uma migração já lançada:
/// crie uma nova.
const MIGRATIONS: &[&str] = &[
    include_str!("../../migrations/0001_init.sql"),
    include_str!("../../migrations/0002_routines.sql"),
    include_str!("../../migrations/0003_health_settings.sql"),
];

pub fn open(path: &Path) -> Result<Connection> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    configure(conn)
}

#[cfg(test)]
pub fn open_in_memory() -> Result<Connection> {
    configure(Connection::open_in_memory()?)
}

fn configure(mut conn: Connection) -> Result<Connection> {
    conn.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&mut conn)?;
    Ok(conn)
}

fn migrate(conn: &mut Connection) -> Result<()> {
    let current: i64 = conn.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let current = usize::try_from(current).unwrap_or(0);
    if current > MIGRATIONS.len() {
        return Err(Error::Validation(format!(
            "o banco está na versão {current}, mais nova que este app ({})",
            MIGRATIONS.len()
        )));
    }
    for (i, sql) in MIGRATIONS.iter().enumerate().skip(current) {
        let tx = conn.transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", (i + 1) as i64)?;
        tx.commit()?;
    }
    Ok(())
}

/// Remove espaços e rejeita texto vazio.
pub(crate) fn required(value: &str, field: &str) -> Result<String> {
    let value = value.trim();
    if value.is_empty() {
        return Err(Error::Validation(format!("{field} é obrigatório")));
    }
    Ok(value.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migra_banco_novo_ate_a_ultima_versao() {
        let conn = open_in_memory().unwrap();
        let version: i64 = conn
            .pragma_query_value(None, "user_version", |r| r.get(0))
            .unwrap();
        assert_eq!(version as usize, MIGRATIONS.len());
    }

    #[test]
    fn migracao_e_idempotente() {
        let dir = std::env::temp_dir().join(format!("task-app-test-{}", std::process::id()));
        let path = dir.join("tasks.db");
        drop(open(&path).unwrap());
        drop(open(&path).unwrap()); // reabrir não reaplica migrações
        std::fs::remove_dir_all(dir).ok();
    }
}
