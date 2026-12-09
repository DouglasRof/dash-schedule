//! Ícone na bandeja do sistema (área de notificação do Windows).

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Manager, Wry};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_window_state::AppHandleExt as _;

use crate::window;

/// Item "Iniciar com o Windows" do menu, para refletir mudanças feitas nas configurações.
struct AutostartItem(CheckMenuItem<Wry>);

/// Atualiza a marca do item "Iniciar com o Windows" no menu da bandeja.
pub fn sync_autostart(app: &AppHandle, enabled: bool) {
    if let Some(item) = app.try_state::<AutostartItem>() {
        let _ = item.0.set_checked(enabled);
    }
}

pub fn setup(app: &App) -> tauri::Result<()> {
    let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);

    let open_label = format!("Abrir {}", app.package_info().name);
    let open = MenuItem::with_id(app, "open", open_label, true, None::<&str>)?;
    let new_task = MenuItem::with_id(
        app,
        "new_task",
        "Nova tarefa",
        true,
        Some(crate::SHORTCUT_LABEL),
    )?;
    let floating = MenuItem::with_id(app, "floating", "Modo flutuante", true, None::<&str>)?;
    let autostart = CheckMenuItem::with_id(
        app,
        "autostart",
        "Iniciar com o Windows",
        true,
        autostart_enabled,
        None::<&str>,
    )?;
    app.manage(AutostartItem(autostart.clone()));
    let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &open,
            &new_task,
            &floating,
            &PredefinedMenuItem::separator(app)?,
            &autostart,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip(app.package_info().name.clone())
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "open" => window::show_main(app),
            "new_task" => window::show_main_for_new_task(app),
            "floating" => {
                let _ = window::toggle_floating(app);
            }
            "autostart" => toggle_autostart(app, &autostart),
            "quit" => quit_app(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn toggle_autostart(app: &AppHandle, item: &CheckMenuItem<Wry>) {
    let manager = app.autolaunch();
    let enabled = manager.is_enabled().unwrap_or(false);
    let result = if enabled {
        manager.disable()
    } else {
        manager.enable()
    };
    if let Err(e) = result {
        eprintln!("não foi possível alterar o início automático: {e}");
    }
    // Reflete o estado real (mesmo se a alteração falhou)
    let _ = item.set_checked(manager.is_enabled().unwrap_or(enabled));
}

/// Única forma de encerrar o app: fechar a janela só esconde na bandeja.
pub fn quit_app(app: &AppHandle) {
    let _ = app.save_window_state(crate::WINDOW_STATE_FLAGS);
    app.exit(0);
}
