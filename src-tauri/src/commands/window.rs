use tauri::AppHandle;

use crate::error::Result;
use crate::window;

#[tauri::command]
pub fn show_main_window(app: AppHandle) {
    window::show_main(&app);
}

#[tauri::command]
pub fn toggle_floating_window(app: AppHandle) -> Result<()> {
    Ok(window::toggle_floating(&app)?)
}

#[tauri::command]
pub fn hide_floating_window(app: AppHandle) {
    window::hide_floating(&app);
}
