use tauri::State;

use super::Db;
use crate::db::checklist;
use crate::error::Result;
use crate::models::{ChecklistItem, ChecklistItemPatch};

#[tauri::command]
pub fn add_checklist_item(db: State<Db>, task_id: i64, title: String) -> Result<ChecklistItem> {
    checklist::add(&db.conn(), task_id, &title)
}

#[tauri::command]
pub fn update_checklist_item(
    db: State<Db>,
    id: i64,
    patch: ChecklistItemPatch,
) -> Result<ChecklistItem> {
    checklist::update(&db.conn(), id, &patch)
}

#[tauri::command]
pub fn delete_checklist_item(db: State<Db>, id: i64) -> Result<()> {
    checklist::delete(&db.conn(), id)
}
