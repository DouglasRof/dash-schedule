use tauri::State;

use super::Db;
use crate::db::routines;
use crate::error::Result;
use crate::models::{Routine, RoutineInput};

// `today` vem do frontend: é a data local do usuário (`YYYY-MM-DD`).

#[tauri::command]
pub fn list_routines(db: State<Db>) -> Result<Vec<Routine>> {
    routines::list(&db.conn())
}

#[tauri::command]
pub fn create_routine(db: State<Db>, input: RoutineInput, today: String) -> Result<Routine> {
    routines::create(&db.conn(), &input, &today)
}

#[tauri::command]
pub fn update_routine(
    db: State<Db>,
    id: i64,
    input: RoutineInput,
    today: String,
) -> Result<Routine> {
    routines::update(&db.conn(), id, &input, &today)
}

#[tauri::command]
pub fn set_routine_active(db: State<Db>, id: i64, active: bool, today: String) -> Result<Routine> {
    routines::set_active(&db.conn(), id, active, &today)
}

#[tauri::command]
pub fn delete_routine(db: State<Db>, id: i64) -> Result<()> {
    routines::delete(&db.conn(), id)
}

/// Cria as tarefas de hoje das rotinas. Retorna quantas foram criadas.
#[tauri::command]
pub fn materialize_routines(db: State<Db>, today: String) -> Result<usize> {
    routines::materialize(&db.conn(), &today)
}
