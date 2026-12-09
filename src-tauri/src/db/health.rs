//! Saúde: hábitos com horários no dia (água, remédio…) e o registro de cada
//! horário feito. Os horários do dia não são gravados antes: saem da agenda do
//! hábito; só o que foi feito vira registro (`health_doses`).

use rusqlite::{Connection, OptionalExtension, Row, params};

use super::{required, tasks};
use crate::error::{Error, Result};
use crate::models::{HealthDose, HealthHabit, HealthHabitInput};

const KINDS: &[&str] = &["water", "medicine", "other"];
const MAX_TIMES: usize = 24;
const COLUMNS: &str = "id, name, kind, dose, times, weekdays, active, created_at";

fn from_row(row: &Row) -> rusqlite::Result<HealthHabit> {
    let times: String = row.get(4)?;
    Ok(HealthHabit {
        id: row.get(0)?,
        name: row.get(1)?,
        kind: row.get(2)?,
        dose: row.get(3)?,
        times: times
            .split(',')
            .filter(|t| !t.is_empty())
            .map(String::from)
            .collect(),
        weekdays: row.get(5)?,
        active: row.get(6)?,
        created_at: row.get(7)?,
    })
}

fn dose_from_row(row: &Row) -> rusqlite::Result<HealthDose> {
    Ok(HealthDose {
        id: row.get(0)?,
        habit_id: row.get(1)?,
        date: row.get(2)?,
        time: row.get(3)?,
        taken_at: row.get(4)?,
    })
}

/// "9:5" não; "09:05" sim.
fn is_time(t: &str) -> bool {
    let b = t.as_bytes();
    b.len() == 5
        && b[2] == b':'
        && t[..2].parse::<u8>().is_ok_and(|h| h < 24)
        && t[3..].parse::<u8>().is_ok_and(|m| m < 60)
}

fn validate(input: &HealthHabitInput) -> Result<(String, String, String, String)> {
    let name = required(&input.name, "nome")?;
    if !KINDS.contains(&input.kind.as_str()) {
        return Err(Error::Validation(format!(
            "tipo inválido: \"{}\"",
            input.kind
        )));
    }
    if input.weekdays == 0 || input.weekdays > 127 {
        return Err(Error::Validation(
            "escolha pelo menos um dia da semana".into(),
        ));
    }
    let mut times: Vec<String> = input.times.iter().map(|t| t.trim().to_string()).collect();
    if let Some(bad) = times.iter().find(|t| !is_time(t)) {
        return Err(Error::Validation(format!(
            "horário inválido: \"{bad}\" (use HH:MM)"
        )));
    }
    times.sort();
    times.dedup();
    if times.is_empty() {
        return Err(Error::Validation("adicione pelo menos um horário".into()));
    }
    if times.len() > MAX_TIMES {
        return Err(Error::Validation(format!(
            "no máximo {MAX_TIMES} horários por dia"
        )));
    }
    Ok((
        name,
        input.kind.clone(),
        input.dose.trim().to_string(),
        times.join(","),
    ))
}

pub fn list(conn: &Connection) -> Result<Vec<HealthHabit>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {COLUMNS} FROM health_habits ORDER BY active DESC, name COLLATE NOCASE"
    ))?;
    let rows = stmt.query_map([], from_row)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn get(conn: &Connection, id: i64) -> Result<HealthHabit> {
    conn.query_row(
        &format!("SELECT {COLUMNS} FROM health_habits WHERE id = ?1"),
        [id],
        from_row,
    )
    .optional()?
    .ok_or(Error::NotFound)
}

pub fn create(conn: &Connection, input: &HealthHabitInput) -> Result<HealthHabit> {
    let (name, kind, dose, times) = validate(input)?;
    conn.execute(
        "INSERT INTO health_habits (name, kind, dose, times, weekdays) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![name, kind, dose, times, input.weekdays],
    )?;
    get(conn, conn.last_insert_rowid())
}

pub fn update(conn: &Connection, id: i64, input: &HealthHabitInput) -> Result<HealthHabit> {
    let (name, kind, dose, times) = validate(input)?;
    let changed = conn.execute(
        "UPDATE health_habits SET name = ?1, kind = ?2, dose = ?3, times = ?4, weekdays = ?5
         WHERE id = ?6",
        params![name, kind, dose, times, input.weekdays, id],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

pub fn set_active(conn: &Connection, id: i64, active: bool) -> Result<HealthHabit> {
    if conn.execute(
        "UPDATE health_habits SET active = ?1 WHERE id = ?2",
        params![active, id],
    )? == 0
    {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Exclui o hábito e o histórico dele.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    if conn.execute("DELETE FROM health_habits WHERE id = ?1", [id])? == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

/// Registros feitos a partir de `from` (`YYYY-MM-DD`).
pub fn list_doses(conn: &Connection, from: &str) -> Result<Vec<HealthDose>> {
    let mut stmt = conn.prepare(
        "SELECT id, habit_id, date, time, taken_at FROM health_doses
         WHERE date >= ?1 ORDER BY date, time",
    )?;
    let rows = stmt.query_map([from], dose_from_row)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// Marca o horário como feito (marcar de novo não duplica).
pub fn take(conn: &Connection, habit_id: i64, date: &str, time: &str) -> Result<HealthDose> {
    if !tasks::is_iso_date(date) || !is_time(time) {
        return Err(Error::Validation(format!(
            "data/horário inválido: {date} {time}"
        )));
    }
    get(conn, habit_id)?;
    conn.execute(
        "INSERT OR IGNORE INTO health_doses (habit_id, date, time) VALUES (?1, ?2, ?3)",
        params![habit_id, date, time],
    )?;
    Ok(conn.query_row(
        "SELECT id, habit_id, date, time, taken_at FROM health_doses
         WHERE habit_id = ?1 AND date = ?2 AND time = ?3",
        params![habit_id, date, time],
        dose_from_row,
    )?)
}

pub fn untake(conn: &Connection, habit_id: i64, date: &str, time: &str) -> Result<()> {
    conn.execute(
        "DELETE FROM health_doses WHERE habit_id = ?1 AND date = ?2 AND time = ?3",
        params![habit_id, date, time],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    fn water(times: &[&str]) -> HealthHabitInput {
        HealthHabitInput {
            name: "Beber água".into(),
            kind: "water".into(),
            dose: " 500 ml ".into(),
            times: times.iter().map(|t| t.to_string()).collect(),
            weekdays: 127,
        }
    }

    #[test]
    fn cria_com_horarios_ordenados_e_sem_repeticao() {
        let conn = open_in_memory().unwrap();
        let h = create(&conn, &water(&["18:00", "09:00", "14:00", "09:00"])).unwrap();
        assert_eq!(h.times, ["09:00", "14:00", "18:00"]);
        assert_eq!(h.dose, "500 ml");
        assert!(h.active);
        assert_eq!(list(&conn).unwrap(), [h]);
    }

    #[test]
    fn valida() {
        let conn = open_in_memory().unwrap();
        for bad in [
            water(&[]),
            water(&["9:00"]),
            water(&["24:00"]),
            water(&["10:60"]),
            HealthHabitInput {
                kind: "pizza".into(),
                ..water(&["10:00"])
            },
            HealthHabitInput {
                name: " ".into(),
                ..water(&["10:00"])
            },
            HealthHabitInput {
                weekdays: 0,
                ..water(&["10:00"])
            },
        ] {
            assert!(
                matches!(create(&conn, &bad), Err(Error::Validation(_))),
                "{bad:?}"
            );
        }
    }

    #[test]
    fn marcar_e_desmarcar_horario() {
        let conn = open_in_memory().unwrap();
        let h = create(&conn, &water(&["09:00", "14:00"])).unwrap();
        let dose = take(&conn, h.id, "2026-12-09", "09:00").unwrap();
        assert_eq!(
            (dose.date.as_str(), dose.time.as_str()),
            ("2026-12-09", "09:00")
        );
        // de novo: não duplica
        assert_eq!(
            take(&conn, h.id, "2026-12-09", "09:00").unwrap().id,
            dose.id
        );
        take(&conn, h.id, "2026-12-08", "14:00").unwrap();

        assert_eq!(list_doses(&conn, "2026-12-09").unwrap().len(), 1);
        assert_eq!(list_doses(&conn, "2026-12-01").unwrap().len(), 2);

        untake(&conn, h.id, "2026-12-09", "09:00").unwrap();
        assert_eq!(list_doses(&conn, "2026-12-09").unwrap().len(), 0);
        assert!(take(&conn, h.id, "2026-12-09", "9h").is_err());
        assert!(matches!(
            take(&conn, 999, "2026-12-09", "09:00"),
            Err(Error::NotFound)
        ));
    }

    #[test]
    fn editar_pausar_e_excluir_com_historico() {
        let conn = open_in_memory().unwrap();
        let h = create(&conn, &water(&["09:00"])).unwrap();
        take(&conn, h.id, "2026-12-09", "09:00").unwrap();

        let edited = update(
            &conn,
            h.id,
            &HealthHabitInput {
                name: "Remédio".into(),
                kind: "medicine".into(),
                ..water(&["08:00", "20:00"])
            },
        )
        .unwrap();
        assert_eq!((edited.kind.as_str(), edited.times.len()), ("medicine", 2));
        assert!(!set_active(&conn, h.id, false).unwrap().active);

        delete(&conn, h.id).unwrap();
        assert!(list_doses(&conn, "2000-01-01").unwrap().is_empty());
        assert!(matches!(get(&conn, h.id), Err(Error::NotFound)));
    }
}
