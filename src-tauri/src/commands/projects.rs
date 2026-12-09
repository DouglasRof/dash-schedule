use tauri::State;

use super::Db;
use crate::db::projects;
use crate::error::Result;
use crate::models::{Project, ProjectInput};

#[tauri::command]
pub fn list_projects(db: State<Db>) -> Result<Vec<Project>> {
    projects::list(&db.conn())
}

#[tauri::command]
pub fn create_project(db: State<Db>, input: ProjectInput) -> Result<Project> {
    projects::create(&db.conn(), &input)
}

#[tauri::command]
pub fn update_project(db: State<Db>, id: i64, input: ProjectInput) -> Result<Project> {
    projects::update(&db.conn(), id, &input)
}

#[tauri::command]
pub fn delete_project(db: State<Db>, id: i64) -> Result<()> {
    projects::delete(&db.conn(), id)
}
