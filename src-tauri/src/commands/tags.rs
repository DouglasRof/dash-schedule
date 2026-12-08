use tauri::State;

use super::Db;
use crate::db::tags;
use crate::error::Result;
use crate::models::{Tag, TagInput};

#[tauri::command]
pub fn list_tags(db: State<Db>) -> Result<Vec<Tag>> {
    tags::list(&db.conn())
}

#[tauri::command]
pub fn create_tag(db: State<Db>, input: TagInput) -> Result<Tag> {
    tags::create(&db.conn(), &input)
}

#[tauri::command]
pub fn delete_tag(db: State<Db>, id: i64) -> Result<()> {
    tags::delete(&db.conn(), id)
}
