use tauri::State;

use super::Db;
use crate::db::tasks;
use crate::error::Result;
use crate::models::{Task, TaskInput};

#[tauri::command]
pub fn list_tasks(db: State<Db>) -> Result<Vec<Task>> {
    tasks::list(&db.conn())
}

#[tauri::command]
pub fn create_task(db: State<Db>, input: TaskInput) -> Result<Task> {
    tasks::create(&db.conn(), &input)
}

#[tauri::command]
pub fn update_task(db: State<Db>, id: i64, input: TaskInput) -> Result<Task> {
    tasks::update(&db.conn(), id, &input)
}

#[tauri::command]
pub fn set_task_completed(db: State<Db>, id: i64, completed: bool) -> Result<Task> {
    tasks::set_completed(&db.conn(), id, completed)
}

#[tauri::command]
pub fn delete_task(db: State<Db>, id: i64) -> Result<()> {
    tasks::delete(&db.conn(), id)
}
