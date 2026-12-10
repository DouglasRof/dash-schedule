//! Janelas do app:
//! - **principal**: modo janela normal, com botão na barra de tarefas. Fechar
//!   esconde na bandeja.
//! - **flutuante**: modo flutuante, sem botão na barra de tarefas. É uma ilha
//!   pequena na borda direita da tela que, ao ser clicada, se expande no painel
//!   com as tarefas de hoje. Uma única janela que muda de tamanho.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Window,
};

pub const MAIN: &str = "main";
pub const FLOATING: &str = "floating";

/// Evento enviado à janela principal para focar o campo de nova tarefa.
pub const EVENT_FOCUS_QUICK_ADD: &str = "focus-quick-add";
/// Evento enviado à janela flutuante: `true` = painel expandido, `false` = ilha.
pub const EVENT_FLOATING_EXPANDED: &str = "floating-expanded";
/// Evento enviado à janela flutuante quando ela perde o foco expandida: o
/// frontend anima o painel encolhendo e então pede para recolher.
pub const EVENT_FLOATING_COLLAPSE: &str = "floating-collapse";

/// Tamanhos da janela flutuante (pontos lógicos). A janela é transparente e
/// colada na borda direita; a ilha e o painel são desenhados pelo CSS
/// alinhados à direita e centralizados na vertical. Como a ilha fica no mesmo
/// ponto da tela nos dois tamanhos, a troca de tamanho não aparece.
/// A folga transparente em volta é para a sombra.
const ISLAND_SIZE: (f64, f64) = (64.0, 80.0);
const PANEL_SIZE: (f64, f64) = (360.0, 580.0);

/// Logo depois de expandir, o Windows pode devolver o foco a outro programa.
/// Nesse intervalo, perder o foco não recolhe o painel: ele pega o foco de volta.
const EXPAND_GRACE: Duration = Duration::from_millis(600);

/// Chave da configuração com a altura da ilha na borda (0 = topo, 1 = base).
const OFFSET_SETTING: &str = "islandOffset";
const DEFAULT_OFFSET: f64 = 0.5;

#[derive(Default)]
pub struct FloatingState {
    expanded: Mutex<bool>,
    expanded_at: Mutex<Option<Instant>>,
    /// Altura atual da ilha (fração da área útil); `None` = ler das configurações
    offset: Mutex<Option<f64>>,
}

/// Altura da ilha: a da memória (durante o arrasto) ou a salva nas configurações.
fn island_offset(app: &AppHandle) -> f64 {
    if let Some(state) = app.try_state::<FloatingState>()
        && let Some(offset) = *lock(&state.offset)
    {
        return offset;
    }
    app.try_state::<crate::commands::Db>()
        .and_then(|db| {
            crate::db::settings::get(&db.conn(), OFFSET_SETTING)
                .ok()
                .flatten()
        })
        .and_then(|v| v.as_f64())
        .unwrap_or(DEFAULT_OFFSET)
        .clamp(0.0, 1.0)
}

/// Arrasto da ilha na borda: `screen_y` é a posição do ponteiro na tela (pontos
/// lógicos). Com `persist`, grava a posição nas configurações (fim do arrasto).
pub fn move_island(app: &AppHandle, screen_y: f64, persist: bool) -> tauri::Result<()> {
    let Some(floating) = app.get_webview_window(FLOATING) else {
        return Ok(());
    };
    let Some(monitor) = floating.primary_monitor()? else {
        return Ok(());
    };
    let area = monitor.work_area();
    let physical_y = screen_y * monitor.scale_factor();
    let offset =
        ((physical_y - area.position.y as f64) / area.size.height as f64).clamp(0.05, 0.95);
    if let Some(state) = app.try_state::<FloatingState>() {
        *lock(&state.offset) = Some(offset);
        if *lock(&state.expanded) {
            return Ok(()); // o painel aberto não se move
        }
    }
    if persist && let Some(db) = app.try_state::<crate::commands::Db>() {
        let _ = crate::db::settings::set(&db.conn(), OFFSET_SETTING, &offset.into());
    }
    resize(app, &floating, false)
}

/// Volta a ilha para o meio da borda.
pub fn reset_island_position(app: &AppHandle) -> tauri::Result<()> {
    if let Some(state) = app.try_state::<FloatingState>() {
        *lock(&state.offset) = Some(DEFAULT_OFFSET);
    }
    if let Some(db) = app.try_state::<crate::commands::Db>() {
        let _ = crate::db::settings::set(&db.conn(), OFFSET_SETTING, &DEFAULT_OFFSET.into());
    }
    match app.get_webview_window(FLOATING) {
        Some(floating)
            if !app
                .try_state::<FloatingState>()
                .is_some_and(|s| *lock(&s.expanded)) =>
        {
            resize(app, &floating, false)
        }
        _ => Ok(()),
    }
}

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn reveal(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

/// Volta para o modo janela normal.
pub fn show_main(app: &AppHandle) {
    hide_floating(app);
    if let Some(window) = app.get_webview_window(MAIN) {
        reveal(&window);
        // A janela principal nasce escondida (para o app poder iniciar na bandeja)
        // e, nesse caso, o Windows pode não criar o botão na barra de tarefas.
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

/// Entra ou sai do modo flutuante. Ao entrar, a janela principal é escondida
/// e aparece a ilha. A janela flutuante é criada só no primeiro uso.
pub fn toggle_floating(app: &AppHandle) -> tauri::Result<()> {
    match app.get_webview_window(FLOATING) {
        Some(floating) if floating.is_visible()? => floating.hide(),
        Some(floating) => enter_floating(app, &floating),
        None => {
            // No Windows, criar uma janela dentro de um comando síncrono ou de um
            // evento do menu trava o WebView2 (a janela fica em branco). Por isso
            // a criação roda numa tarefa assíncrona.
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                let result = create_floating(&app).and_then(|w| enter_floating(&app, &w));
                if let Err(e) = result {
                    eprintln!("não foi possível abrir o modo flutuante: {e}");
                }
            });
            Ok(())
        }
    }
}

pub fn hide_floating(app: &AppHandle) {
    if let Some(floating) = app.get_webview_window(FLOATING) {
        let _ = floating.hide();
    }
}

/// Expande a ilha no painel (`true`) ou recolhe o painel na ilha (`false`).
pub fn set_floating_expanded(app: &AppHandle, expanded: bool) -> tauri::Result<()> {
    let Some(floating) = app.get_webview_window(FLOATING) else {
        return Ok(());
    };
    resize(app, &floating, expanded)?;
    if expanded {
        let _ = floating.set_focus();
    }
    Ok(())
}

/// Clique fora do painel expandido: recolhe para a ilha.
pub fn on_floating_blur(window: &Window) {
    let app = window.app_handle();
    let Some(state) = app.try_state::<FloatingState>() else {
        return;
    };
    if !*lock(&state.expanded) {
        return; // a ilha continua onde está
    }
    let just_expanded = lock(&state.expanded_at).is_some_and(|t| t.elapsed() < EXPAND_GRACE);
    if just_expanded {
        // Acabou de expandir: o foco foi "roubado", não foi o usuário clicando fora
        let _ = window.set_focus();
        return;
    }
    // O frontend anima o painel encolhendo e depois chama `set_floating_expanded(false)`
    let _ = app.emit_to(FLOATING, EVENT_FLOATING_COLLAPSE, ());
}

fn enter_floating(app: &AppHandle, floating: &WebviewWindow) -> tauri::Result<()> {
    resize(app, floating, false)?;
    // A ilha aparece sem roubar o foco do que você estava fazendo
    floating.show()?;
    if let Some(main) = app.get_webview_window(MAIN) {
        let _ = main.hide();
    }
    Ok(())
}

/// Ajusta tamanho e posição: colada na borda direita da área útil do monitor
/// principal, na altura escolhida pelo usuário (o painel cresce para a esquerda,
/// centrado na ilha e sem sair da tela).
fn resize(app: &AppHandle, floating: &WebviewWindow, expanded: bool) -> tauri::Result<()> {
    if let Some(state) = app.try_state::<FloatingState>() {
        *lock(&state.expanded) = expanded;
        if expanded {
            *lock(&state.expanded_at) = Some(Instant::now());
        }
    }

    // Recolhendo: a tela troca para a ilha antes de a janela encolher
    if !expanded {
        let _ = app.emit_to(FLOATING, EVENT_FLOATING_EXPANDED, false);
    }

    let (width, height) = if expanded { PANEL_SIZE } else { ISLAND_SIZE };
    if let Some(monitor) = floating.primary_monitor()? {
        let scale = monitor.scale_factor();
        let area = monitor.work_area();
        let (w, h) = (
            (width * scale).round() as i32,
            (height * scale).round() as i32,
        );
        let x = area.position.x + area.size.width as i32 - w;
        let center_y =
            area.position.y + (area.size.height as f64 * island_offset(app)).round() as i32;
        let max_y = area.position.y + area.size.height as i32 - h;
        let y = (center_y - h / 2).clamp(area.position.y, max_y.max(area.position.y));
        floating.set_position(PhysicalPosition::new(x, y))?;
    }
    floating.set_size(LogicalSize::new(width, height))?;

    // Expandindo: a tela troca para o painel depois de a janela crescer
    if expanded {
        let _ = app.emit_to(FLOATING, EVENT_FLOATING_EXPANDED, true);
    }
    Ok(())
}

fn create_floating(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(app, FLOATING, WebviewUrl::App("index.html".into()))
        .title(app.package_info().name.clone())
        .inner_size(ISLAND_SIZE.0, ISLAND_SIZE.1)
        .resizable(false)
        .decorations(false)
        // Fundo transparente: a ilha e o painel têm cantos arredondados e sombra via CSS
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        // No modo flutuante o app não aparece na barra de tarefas
        .skip_taskbar(true)
        .focused(false)
        // Criada escondida: só aparece depois de posicionada
        .visible(false)
        .build()
}
