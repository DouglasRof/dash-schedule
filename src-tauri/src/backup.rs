//! Backup automático do banco: uma cópia por dia na pasta `backups`, ao lado do
//! `tasks.db`, guardando as últimas [`KEEP`]. Usa `VACUUM INTO`, que gera uma
//! cópia consistente mesmo com o app em uso.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::Connection;

use crate::error::{Error, Result};

pub const DIR: &str = "backups";
const KEEP: usize = 7;
const PREFIX: &str = "tasks-";

/// Data de hoje (UTC) em `YYYY-MM-DD`, sem depender de bibliotecas de data.
fn today_utc() -> String {
    let days = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() / 86_400)
        .unwrap_or(0) as i64;
    civil_from_days(days)
}

/// Dias desde 1970-01-01 → data (algoritmo de Howard Hinnant).
fn civil_from_days(days: i64) -> String {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}")
}

/// Cria a cópia de hoje, se ainda não existir, e apaga as mais antigas.
/// Retorna o caminho do backup criado (ou `None` se já havia um de hoje).
pub fn daily(db_path: &Path) -> Result<Option<PathBuf>> {
    let dir = backup_dir(db_path);
    let target = dir.join(format!("{PREFIX}{}.db", today_utc()));
    if target.exists() {
        return Ok(None);
    }
    let created = write_copy(db_path, &target)?;
    prune(&dir)?;
    Ok(Some(created))
}

/// Backup na hora (botão nas configurações), com data e hora no nome.
pub fn now(db_path: &Path) -> Result<PathBuf> {
    let dir = backup_dir(db_path);
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let stamp = format!("{}-{:05}", today_utc(), secs % 86_400);
    let path = write_copy(db_path, &dir.join(format!("{PREFIX}{stamp}.db")))?;
    prune(&dir)?;
    Ok(path)
}

pub fn backup_dir(db_path: &Path) -> PathBuf {
    db_path.parent().unwrap_or(Path::new(".")).join(DIR)
}

fn write_copy(db_path: &Path, target: &Path) -> Result<PathBuf> {
    if let Some(dir) = target.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let target_str = target
        .to_str()
        .ok_or_else(|| Error::Validation("caminho do backup inválido".into()))?;
    // Conexão própria: não bloqueia a conexão usada pelo app
    let conn = Connection::open(db_path)?;
    conn.execute("VACUUM INTO ?1", [target_str])?;
    Ok(target.to_path_buf())
}

/// Mantém só os `KEEP` backups mais recentes (o nome começa pela data, então a
/// ordem alfabética é a cronológica).
fn prune(dir: &Path) -> Result<()> {
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)?
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with(PREFIX) && n.ends_with(".db"))
        })
        .collect();
    files.sort();
    let excess = files.len().saturating_sub(KEEP);
    for old in &files[..excess] {
        std::fs::remove_file(old)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    #[test]
    fn datas() {
        assert_eq!(civil_from_days(0), "1970-01-01");
        assert_eq!(civil_from_days(19_782), "2024-02-29");
        assert_eq!(civil_from_days(20_796), "2026-12-09");
    }

    #[test]
    fn copia_do_dia_e_limpeza() {
        let dir = std::env::temp_dir().join(format!("task-app-backup-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let db_path = dir.join("tasks.db");
        let conn = db::open(&db_path).unwrap();
        conn.execute("INSERT INTO projects (name) VALUES ('Casa')", [])
            .unwrap();

        let created = daily(&db_path).unwrap().expect("deveria criar o de hoje");
        assert!(daily(&db_path).unwrap().is_none(), "um por dia");

        // o backup é um banco válido, com os dados
        let copy = Connection::open(&created).unwrap();
        let n: i64 = copy
            .query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))
            .unwrap();
        assert_eq!(n, 1);

        // antigos além do limite são apagados
        let backups = backup_dir(&db_path);
        for day in 1..=9 {
            std::fs::write(backups.join(format!("{PREFIX}2000-01-0{day}.db")), b"x").unwrap();
        }
        prune(&backups).unwrap();
        let left = std::fs::read_dir(&backups).unwrap().count();
        assert_eq!(left, KEEP);
        assert!(created.exists(), "o mais recente fica");
        std::fs::remove_dir_all(dir).ok();
    }
}
