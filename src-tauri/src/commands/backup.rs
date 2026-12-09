use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

use crate::backup;
use crate::error::{Error, Result};

fn db_path(app: &AppHandle) -> Result<std::path::PathBuf> {
    Ok(app.path().app_data_dir()?.join(crate::DB_FILE))
}

/// Faz um backup agora e retorna o caminho.
#[tauri::command]
pub async fn backup_now(app: AppHandle) -> Result<String> {
    Ok(backup::now(&db_path(&app)?)?.display().to_string())
}

/// Abre a pasta de backups no Explorador de Arquivos.
#[tauri::command]
pub fn open_backups_folder(app: AppHandle) -> Result<()> {
    let dir = backup::backup_dir(&db_path(&app)?);
    std::fs::create_dir_all(&dir)?;
    app.opener()
        .open_path(dir.display().to_string(), None::<&str>)
        .map_err(|e| Error::Validation(format!("não foi possível abrir a pasta: {e}")))
}
