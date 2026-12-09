use tauri::State;

use super::Db;
use crate::db::import;
use crate::error::Result;
use crate::models::{ImportPayload, ImportResult};

#[tauri::command]
pub fn import_data(db: State<Db>, payload: ImportPayload, today: String) -> Result<ImportResult> {
    import::import(&db.conn(), &payload, &today)
}
