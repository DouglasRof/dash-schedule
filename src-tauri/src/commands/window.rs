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

#[tauri::command]
pub fn move_island(app: AppHandle, screen_y: f64, persist: bool) -> Result<()> {
    Ok(window::move_island(&app, screen_y, persist)?)
}

#[tauri::command]
pub fn reset_island_position(app: AppHandle) -> Result<()> {
    Ok(window::reset_island_position(&app)?)
}

/// Agenda os avisos do Pomodoro (substitui os anteriores; vazio cancela).
#[tauri::command]
pub fn set_pomodoro_alarms(app: AppHandle, alarms: Vec<crate::alarms::Alarm>) {
    crate::alarms::schedule(&app, alarms);
}
