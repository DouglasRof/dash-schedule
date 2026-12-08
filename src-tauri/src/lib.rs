mod commands;
mod db;
mod error;
mod models;

use std::sync::Mutex;

use tauri::Manager;

use commands::Db;

const DB_FILE: &str = "tasks.db";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // Windows: %APPDATA%\com.taskapp.desktop\tasks.db
            let path = app.path().app_data_dir()?.join(DB_FILE);
            let conn = db::open(&path)?;
            app.manage(Db(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            commands::list_projects,
            commands::create_project,
            commands::update_project,
            commands::delete_project,
            commands::list_tags,
            commands::create_tag,
            commands::delete_tag,
            commands::list_tasks,
            commands::create_task,
            commands::update_task,
            commands::set_task_completed,
            commands::delete_task,
            commands::add_checklist_item,
            commands::update_checklist_item,
            commands::delete_checklist_item,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Task App");
}
