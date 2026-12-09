use tauri::AppHandle;

use crate::error::Result;
use crate::window;

#[tauri::command]
pub fn show_main_window(app: AppHandle) {
    window::show_main(&app);
}

// Comandos que podem criar janelas precisam ser async (ver window::toggle_floating)
#[tauri::command]
pub async fn toggle_floating_window(app: AppHandle) -> Result<()> {
    Ok(window::toggle_floating(&app)?)
}

#[tauri::command]
pub fn hide_floating_window(app: AppHandle) {
    window::hide_floating(&app);
}

#[tauri::command]
pub fn set_floating_expanded(app: AppHandle, expanded: bool) -> Result<()> {
    Ok(window::set_floating_expanded(&app, expanded)?)
}
