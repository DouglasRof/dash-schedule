use std::collections::HashMap;

use serde_json::Value;
use tauri::{AppHandle, State};
use tauri_plugin_autostart::ManagerExt;

use super::Db;
use crate::db::settings;
use crate::error::{Error, Result};

#[tauri::command]
pub fn get_settings(db: State<Db>) -> Result<HashMap<String, Value>> {
    settings::get_all(&db.conn())
}

#[tauri::command]
pub fn set_setting(db: State<Db>, key: String, value: Value) -> Result<()> {
    settings::set(&db.conn(), &key, &value)
}

#[tauri::command]
pub fn autostart_enabled(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

/// Liga/desliga o início com o Windows e atualiza o item do menu da bandeja.
#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool> {
    let manager = app.autolaunch();
    let result = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    result.map_err(|e| Error::Validation(format!("não foi possível alterar: {e}")))?;
    let now = manager.is_enabled().unwrap_or(enabled);
    crate::tray::sync_autostart(&app, now);
    Ok(now)
}
