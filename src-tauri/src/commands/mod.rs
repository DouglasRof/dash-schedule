//! Comandos expostos ao frontend via `invoke`. São finos: pegam a conexão
//! e delegam para `crate::db`, onde fica a lógica (e os testes).

mod app;
mod backup;
mod checklist;
mod files;
mod health;
mod import;
mod projects;
mod routines;
mod settings;
mod tags;
mod tasks;
mod window;

pub use app::*;
pub use backup::*;
pub use checklist::*;
pub use files::*;
pub use health::*;
pub use import::*;
pub use projects::*;
pub use routines::*;
pub use settings::*;
pub use tags::*;
pub use tasks::*;
pub use window::*;

use std::sync::{Mutex, MutexGuard};

use rusqlite::Connection;

/// Conexão única com o SQLite, compartilhada entre os comandos.
pub struct Db(pub Mutex<Connection>);

impl Db {
    pub(crate) fn conn(&self) -> MutexGuard<'_, Connection> {
        // Se um comando entrou em pânico com o lock, a conexão continua válida.
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }
}
