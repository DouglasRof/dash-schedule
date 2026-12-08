//! Comandos expostos ao frontend via `invoke`.

use serde::Serialize;
use tauri::AppHandle;

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct AppInfo {
    pub name: String,
    pub version: String,
}

/// Retorna nome e versão do app (lidos do `tauri.conf.json`).
#[tauri::command]
pub fn app_info(app: AppHandle) -> AppInfo {
    let pkg = app.package_info();
    AppInfo {
        name: pkg.name.clone(),
        version: pkg.version.to_string(),
    }
}
