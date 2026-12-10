//! Avisos com horário marcado (fim do foco e da pausa do Pomodoro).
//!
//! Ficam no Rust porque, com a janela escondida na bandeja, o WebView2 "freia"
//! os timers do JavaScript (até 1 vez por minuto) e o aviso sairia atrasado.
//! Agendar de novo substitui os avisos anteriores; uma lista vazia cancela tudo.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Deserialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

/// Evento enviado às janelas quando um aviso dispara (para atualizarem o estado).
pub const EVENT_ALARM: &str = "pomodoro-alarm";

#[derive(Debug, Clone, Deserialize)]
pub struct Alarm {
    /// Milissegundos desde 1970
    pub at: i64,
    pub title: String,
    pub body: String,
}

/// Geração atual: cada novo agendamento invalida os anteriores.
#[derive(Default)]
pub struct Alarms(AtomicU64);

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn schedule(app: &AppHandle, mut alarms: Vec<Alarm>) {
    let Some(state) = app.try_state::<Alarms>() else {
        return;
    };
    let generation = state.0.fetch_add(1, Ordering::SeqCst) + 1;
    if alarms.is_empty() {
        return;
    }
    alarms.sort_by_key(|a| a.at);

    let app = app.clone();
    std::thread::spawn(move || {
        let current = || app.state::<Alarms>().0.load(Ordering::SeqCst);
        for alarm in alarms {
            // Dorme em passos curtos para perceber um cancelamento logo
            loop {
                if current() != generation {
                    return;
                }
                let left = alarm.at - now_ms();
                if left <= 0 {
                    break;
                }
                std::thread::sleep(Duration::from_millis(left.min(1_000) as u64));
            }
            let _ = app
                .notification()
                .builder()
                .title(&alarm.title)
                .body(&alarm.body)
                .show();
            let _ = app.emit(EVENT_ALARM, ());
        }
    });
}
