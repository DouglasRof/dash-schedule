//! Abrir e salvar arquivos de texto com os diálogos nativos do Windows.

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

use crate::error::{Error, Result};

#[derive(Debug, Deserialize)]
pub struct FileFilter {
    pub name: String,
    pub extensions: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct OpenedFile {
    pub name: String,
    pub content: String,
}

fn exts(filter: &FileFilter) -> Vec<&str> {
    filter.extensions.iter().map(String::as_str).collect()
}

/// Mostra "Salvar como" e grava o conteúdo. Retorna o caminho, ou `None` se cancelado.
/// (Async: os diálogos bloqueiam e não podem rodar na thread principal.)
#[tauri::command]
pub async fn save_text_file(
    app: AppHandle,
    default_name: String,
    content: String,
    filter: FileFilter,
) -> Result<Option<String>> {
    let picked = app
        .dialog()
        .file()
        .set_file_name(default_name)
        .add_filter(filter.name.clone(), &exts(&filter))
        .blocking_save_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked
        .into_path()
        .map_err(|e| Error::Validation(format!("caminho inválido: {e}")))?;
    std::fs::write(&path, content)?;
    Ok(Some(path.display().to_string()))
}

/// Mostra "Abrir" e lê o arquivo como texto. Retorna `None` se cancelado.
#[tauri::command]
pub async fn open_text_file(
    app: AppHandle,
    filters: Vec<FileFilter>,
) -> Result<Option<OpenedFile>> {
    let mut dialog = app.dialog().file();
    for filter in &filters {
        dialog = dialog.add_filter(filter.name.clone(), &exts(filter));
    }
    let Some(picked) = dialog.blocking_pick_file() else {
        return Ok(None);
    };
    let path = picked
        .into_path()
        .map_err(|e| Error::Validation(format!("caminho inválido: {e}")))?;
    let bytes = std::fs::read(&path)?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    Ok(Some(OpenedFile {
        name,
        content: decode_text(&bytes),
    }))
}

/// UTF-8 (com ou sem BOM). Se não for UTF-8 válido, trata como Windows-1252 —
/// o padrão do Excel em português ao salvar CSV.
fn decode_text(bytes: &[u8]) -> String {
    let bytes = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes);
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => bytes.iter().map(|&b| windows_1252(b)).collect(),
    }
}

fn windows_1252(byte: u8) -> char {
    // 0x80–0x9F diferem do Latin-1; o resto coincide com Unicode
    const HIGH: [char; 32] = [
        '€', '\u{81}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{8D}', 'Ž',
        '\u{8F}', '\u{90}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{9D}',
        'ž', 'Ÿ',
    ];
    match byte {
        0x80..=0x9F => HIGH[(byte - 0x80) as usize],
        _ => byte as char,
    }
}

#[cfg(test)]
mod tests {
    use super::decode_text;

    #[test]
    fn decodifica_utf8_com_bom_e_windows_1252() {
        assert_eq!(decode_text("\u{FEFF}Título".as_bytes()), "Título");
        assert_eq!(decode_text(b"Ol\xE1, a\xE7\xE3o \x80"), "Olá, ação €");
    }
}
