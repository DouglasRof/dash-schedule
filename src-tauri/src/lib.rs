mod alarms;
mod backup;
mod commands;
mod db;
mod error;
mod models;
mod tray;
mod window;

use std::sync::Mutex;

use tauri::{Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_window_state::StateFlags;

use commands::Db;

pub(crate) const DB_FILE: &str = "tasks.db";

#[cfg(debug_assertions)]
const SHORTCUT_MODIFIERS: Modifiers = Modifiers::CONTROL
    .union(Modifiers::ALT)
    .union(Modifiers::SHIFT);
#[cfg(not(debug_assertions))]
const SHORTCUT_MODIFIERS: Modifiers = Modifiers::CONTROL.union(Modifiers::ALT);

/// Texto do atalho global (menu da bandeja).
pub(crate) const SHORTCUT_LABEL: &str = if cfg!(debug_assertions) {
    "Ctrl+Alt+Shift+Y"
} else {
    "Ctrl+Alt+Y"
};

/// Argumento usado pelo início automático: abre direto na bandeja.
const ARG_MINIMIZED: &str = "--minimized";

/// O que é lembrado das janelas entre execuções (a visibilidade não).
pub(crate) const WINDOW_STATE_FLAGS: StateFlags = StateFlags::SIZE
    .union(StateFlags::POSITION)
    .union(StateFlags::MAXIMIZED);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Ctrl+Alt+Y: abre o app para adicionar tarefa (ou esconde, se já estiver em foco).
    // No build de desenvolvimento (Tascker Dev) é Ctrl+Alt+Shift+Y, para poder
    // rodar ao lado do app instalado.
    let shortcut = Shortcut::new(Some(SHORTCUT_MODIFIERS), Code::KeyY);

    tauri::Builder::default()
        // Precisa ser o primeiro plugin: abrir o app de novo só mostra a janela existente
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_main(app);
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(WINDOW_STATE_FLAGS)
                // A janela flutuante é sempre posicionada na borda direita
                .with_denylist(&[window::FLOATING])
                .build(),
        )
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .args([ARG_MINIMIZED])
                .build(),
        )
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, pressed, event| {
                    if pressed == &shortcut && event.state() == ShortcutState::Pressed {
                        window::toggle_main(app);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            // Windows: %APPDATA%\com.taskapp.desktop\tasks.db
            let path = app.path().app_data_dir()?.join(DB_FILE);
            let conn = db::open(&path)?;
            app.manage(Db(Mutex::new(conn)));

            // Backup do dia em segundo plano (não atrasa a abertura)
            std::thread::spawn(move || {
                if let Err(e) = backup::daily(&path) {
                    eprintln!("backup automático falhou: {e}");
                }
            });
            app.manage(window::FloatingState::default());
            app.manage(alarms::Alarms::default());

            tray::setup(app)?;

            // Atualização automática: só com a configuração de assinatura presente
            // (src-tauri/tauri.updater.conf.json, aplicada no build de release).
            // Sem ela (ex.: desenvolvimento), o app funciona normalmente sem atualizador.
            if app.config().plugins.0.contains_key("updater") {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
            }

            // Se outro programa já usa o atalho, o app abre normalmente sem ele
            if let Err(e) = app.global_shortcut().register(shortcut) {
                eprintln!("atalho global {SHORTCUT_LABEL} indisponível: {e}");
            }

            let minimized = std::env::args().any(|a| a == ARG_MINIMIZED);
            if !minimized {
                window::show_main(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            // Fechar (X ou Alt+F4) só esconde: o app continua na bandeja
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let _ = window.hide();
            }
            WindowEvent::Focused(false) if window.label() == window::FLOATING => {
                window::on_floating_blur(window);
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            commands::list_projects,
            commands::create_project,
            commands::update_project,
            commands::delete_project,
            commands::list_routines,
            commands::create_routine,
            commands::update_routine,
            commands::set_routine_active,
            commands::delete_routine,
            commands::materialize_routines,
            commands::import_data,
            commands::list_health_habits,
            commands::create_health_habit,
            commands::update_health_habit,
            commands::set_health_habit_active,
            commands::delete_health_habit,
            commands::list_health_doses,
            commands::take_health_dose,
            commands::untake_health_dose,
            commands::get_settings,
            commands::set_setting,
            commands::autostart_enabled,
            commands::set_autostart,
            commands::save_text_file,
            commands::open_text_file,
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
            commands::show_main_window,
            commands::toggle_floating_window,
            commands::hide_floating_window,
            commands::set_floating_expanded,
            commands::move_island,
            commands::backup_now,
            commands::set_pomodoro_alarms,
            commands::open_backups_folder,
            commands::reset_island_position,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Tascker");
}
