//! Janelas do app: a principal (escondida na bandeja ao fechar) e o painel
//! rápido ("floating"), que abre no canto da barra de tarefas, perto do relógio.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    Window,
};

pub const MAIN: &str = "main";
pub const FLOATING: &str = "floating";

/// Evento enviado à janela principal para focar o campo de nova tarefa.
pub const EVENT_FOCUS_QUICK_ADD: &str = "focus-quick-add";

const PANEL_WIDTH: f64 = 340.0;
const PANEL_HEIGHT: f64 = 480.0;
/// Distância do painel até a borda da área útil (acima da barra de tarefas).
const PANEL_MARGIN: f64 = 12.0;

/// Clicar no ícone da bandeja com o painel aberto tira o foco dele (que se
/// esconde) e logo em seguida dispara o clique. Sem esta folga, o clique
/// reabriria o painel que acabou de fechar.
const REOPEN_GUARD: Duration = Duration::from_millis(300);

/// Logo depois de abrir, o Windows pode devolver o foco para a barra de tarefas
/// (clique na bandeja) ou para outro programa. Nesse intervalo, perder o foco
/// não recolhe o painel: ele pega o foco de volta.
const OPEN_GRACE: Duration = Duration::from_millis(600);

#[derive(Default)]
pub struct PanelState {
    last_auto_hide: Mutex<Option<Instant>>,
    last_shown: Mutex<Option<Instant>>,
}

fn now_in(slot: &Mutex<Option<Instant>>) {
    *slot.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
}

fn within(slot: &Mutex<Option<Instant>>, window: Duration) -> bool {
    slot.lock()
        .unwrap_or_else(|e| e.into_inner())
        .is_some_and(|t| t.elapsed() < window)
}

fn reveal(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn show_main(app: &AppHandle) {
    hide_floating(app);
    if let Some(window) = app.get_webview_window(MAIN) {
        reveal(&window);
        // A janela principal nasce escondida (para o app poder iniciar na bandeja)
        // e, nesse caso, o Windows pode não criar o botão na barra de tarefas.
        // Garantimos o botão depois que ela aparece, para dar para minimizar e voltar.
        let _ = window.set_skip_taskbar(false);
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

/// Abre ou recolhe o painel rápido. Ao abrir, a janela principal é escondida.
/// No modo flutuante o painel tem botão na barra de tarefas: recolher é
/// minimizar para esse botão, e clicar nele traz o painel de volta.
/// O painel é criado só na primeira vez, para não gastar memória à toa.
pub fn toggle_floating(app: &AppHandle) -> tauri::Result<()> {
    match app.get_webview_window(FLOATING) {
        Some(panel) if panel.is_visible()? && !panel.is_minimized()? => panel.minimize(),
        Some(_) if hidden_just_now(app) => Ok(()),
        Some(panel) => {
            show_panel(app, &panel);
            Ok(())
        }
        None => {
            // No Windows, criar uma janela dentro de um comando síncrono ou de um
            // evento do menu trava o WebView2 (a janela fica em branco). Por isso
            // a criação roda numa tarefa assíncrona.
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                match create_panel(&app) {
                    Ok(panel) => show_panel(&app, &panel),
                    Err(e) => eprintln!("não foi possível abrir o painel rápido: {e}"),
                }
            });
            Ok(())
        }
    }
}

pub fn hide_floating(app: &AppHandle) {
    if let Some(panel) = app.get_webview_window(FLOATING) {
        let _ = panel.hide();
    }
}

/// O painel perdeu o foco (clique em outro programa): minimiza para o botão da
/// barra de tarefas, de onde volta com um clique.
pub fn on_panel_blur(window: &Window) {
    let state = window.app_handle().try_state::<PanelState>();
    if let Some(state) = &state
        && within(&state.last_shown, OPEN_GRACE)
    {
        // Acabou de abrir: o foco foi "roubado", não foi o usuário clicando fora
        let _ = window.set_focus();
        return;
    }
    let _ = window.minimize();
    if let Some(state) = state {
        now_in(&state.last_auto_hide);
    }
}

fn hidden_just_now(app: &AppHandle) -> bool {
    app.try_state::<PanelState>()
        .is_some_and(|s| within(&s.last_auto_hide, REOPEN_GUARD))
}

fn show_panel(app: &AppHandle, panel: &WebviewWindow) {
    if let Err(e) = place_above_tray(panel) {
        eprintln!("não foi possível posicionar o painel: {e}");
    }
    if let Some(state) = app.try_state::<PanelState>() {
        now_in(&state.last_shown);
    }
    // Primeiro mostra o painel e dá o foco a ele; só depois esconde a principal.
    // Na ordem inversa, o Windows passaria o foco para outro programa e o
    // painel recolheria na hora.
    reveal(panel);
    if let Some(main) = app.get_webview_window(MAIN) {
        let _ = main.hide();
    }
}

/// Canto inferior direito da área útil do monitor principal, ou seja, logo
/// acima do relógio quando a barra de tarefas está embaixo.
fn place_above_tray(panel: &WebviewWindow) -> tauri::Result<()> {
    let Some(monitor) = panel.primary_monitor()? else {
        return Ok(());
    };
    let area = monitor.work_area();
    let size = panel.outer_size()?;
    let margin = (PANEL_MARGIN * monitor.scale_factor()).round() as i32;
    let x = area.position.x + area.size.width as i32 - size.width as i32 - margin;
    let y = area.position.y + area.size.height as i32 - size.height as i32 - margin;
    panel.set_position(PhysicalPosition::new(x, y))
}

fn create_panel(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(app, FLOATING, WebviewUrl::App("index.html".into()))
        .title("Task App")
        .inner_size(PANEL_WIDTH, PANEL_HEIGHT)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        // Botão na barra de tarefas: é por ele que o painel volta depois de recolher
        .skip_taskbar(false)
        .shadow(true)
        // Criado escondido: só aparece depois de posicionado
        .visible(false)
        .build()
}
