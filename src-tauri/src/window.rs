//! Janelas do app: principal (escondida na bandeja ao fechar) e flutuante.

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const MAIN: &str = "main";
pub const FLOATING: &str = "floating";

/// Evento enviado à janela principal para focar o campo de nova tarefa.
pub const EVENT_FOCUS_QUICK_ADD: &str = "focus-quick-add";

fn reveal(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN) {
        reveal(&window);
    }
}

/// Abre a janela principal já com o cursor no campo de nova tarefa.
pub fn show_main_for_new_task(app: &AppHandle) {
    show_main(app);
    let _ = app.emit_to(MAIN, EVENT_FOCUS_QUICK_ADD, ());
}

/// Atalho global: abre o app (pronto para adicionar tarefa) ou esconde se já estiver em foco.
pub fn toggle_main(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN) else {
        return;
    };
    let focused = window.is_visible().unwrap_or(false) && window.is_focused().unwrap_or(false);
    if focused {
        let _ = window.hide();
    } else {
        show_main_for_new_task(app);
    }
}

/// Mostra ou esconde a janela flutuante. Ela é criada só na primeira vez,
/// para não gastar memória de quem nunca usa o modo flutuante.
pub fn toggle_floating(app: &AppHandle) -> tauri::Result<()> {
    match app.get_webview_window(FLOATING) {
        Some(window) if window.is_visible()? => window.hide(),
        Some(window) => {
            reveal(&window);
            Ok(())
        }
        None => {
            // No Windows, criar uma janela dentro de um comando síncrono ou de um
            // evento do menu trava o WebView2 (a janela fica em branco). Por isso
            // a criação roda numa tarefa assíncrona.
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = create_floating(&app) {
                    eprintln!("não foi possível abrir a janela flutuante: {e}");
                }
            });
            Ok(())
        }
    }
}

pub fn hide_floating(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(FLOATING) {
        let _ = window.hide();
    }
}

fn create_floating(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(app, FLOATING, WebviewUrl::App("index.html".into()))
        .title("Task App: Hoje")
        .inner_size(300.0, 440.0)
        .min_inner_size(240.0, 220.0)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(true)
        .build()
}
