// Integração com o desktop (janelas, eventos). No navegador, tudo vira no-op.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

export const isDesktop = isTauri;

/** Rótulo da janela atual: "main" ou "floating". No navegador, `?floating` simula a flutuante. */
export function windowLabel(): string {
  if (isTauri()) return getCurrentWindow().label;
  return new URLSearchParams(window.location.search).has("floating") ? "floating" : "main";
}

const call = (cmd: string) => (isTauri() ? invoke<void>(cmd) : Promise.resolve());

export const showMainWindow = () => call("show_main_window");
export const toggleFloatingWindow = () => call("toggle_floating_window");
export const hideFloatingWindow = () => call("hide_floating_window");

/** O Rust pede para focar o campo de nova tarefa (bandeja ou Ctrl+Alt+Y). */
export function onFocusQuickAdd(handler: () => void): () => void {
  if (!isTauri()) return () => {};
  const unlisten = listen("focus-quick-add", handler);
  return () => void unlisten.then((fn) => fn());
}

// ---- Modo flutuante: ilha ⇄ painel ----

type ExpandedListener = (expanded: boolean) => void;
const browserListeners = new Set<ExpandedListener>();

/** Expande a ilha no painel ou recolhe. O Rust redimensiona a janela e avisa via evento. */
export function setFloatingExpanded(expanded: boolean): Promise<void> {
  if (isTauri()) return invoke("set_floating_expanded", { expanded });
  // No navegador não há janela para redimensionar: só troca a tela
  browserListeners.forEach((fn) => fn(expanded));
  return Promise.resolve();
}

export function onFloatingExpanded(handler: ExpandedListener): () => void {
  if (!isTauri()) {
    browserListeners.add(handler);
    return () => browserListeners.delete(handler);
  }
  const unlisten = listen<boolean>("floating-expanded", (e) => handler(e.payload));
  return () => void unlisten.then((fn) => fn());
}

/** O painel perdeu o foco: o frontend deve animar o recolhimento e então recolher. */
export function onFloatingCollapse(handler: () => void): () => void {
  if (!isTauri()) {
    window.addEventListener("blur", handler);
    return () => window.removeEventListener("blur", handler);
  }
  const unlisten = listen("floating-collapse", handler);
  return () => void unlisten.then((fn) => fn());
}

// ---- Arquivos ----

export interface FileFilter {
  name: string;
  extensions: string[];
}

export interface OpenedFile {
  name: string;
  content: string;
}

/** Diálogo "Abrir" (no navegador, um seletor de arquivo comum). `null` se cancelado. */
export function openTextFile(filters: FileFilter[]): Promise<OpenedFile | null> {
  if (isTauri()) return invoke("open_text_file", { filters });
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = filters.flatMap((f) => f.extensions.map((e) => `.${e}`)).join(",");
    input.onchange = async () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, content: await file.text() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Diálogo "Salvar como" (no navegador, um download). Retorna o caminho, ou `null` se cancelado. */
export function saveTextFile(
  defaultName: string,
  content: string,
  filter: FileFilter,
): Promise<string | null> {
  if (isTauri()) return invoke("save_text_file", { defaultName, content, filter });
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return Promise.resolve(defaultName);
}

// ---- Sistema ----

export const autostartEnabled = () =>
  isTauri() ? invoke<boolean>("autostart_enabled") : Promise.resolve(false);

export const setAutostart = (enabled: boolean) =>
  isTauri() ? invoke<boolean>("set_autostart", { enabled }) : Promise.resolve(enabled);

/** Arrasto da ilha na borda (posição do ponteiro na tela). */
export const moveIsland = (screenY: number, persist: boolean) =>
  isTauri() ? invoke<void>("move_island", { screenY, persist }) : Promise.resolve();

export const resetIslandPosition = () => call("reset_island_position");

// ---- Backup ----

/** Faz um backup do banco agora; retorna o caminho do arquivo. */
export const backupNow = () =>
  isTauri() ? invoke<string>("backup_now") : Promise.resolve("(disponível só no app instalado)");

export const openBackupsFolder = () => call("open_backups_folder");

/** Versão do app (do `tauri.conf.json`, que lê do package.json). */
export const appVersion = () =>
  isTauri()
    ? invoke<{ version: string }>("app_info").then((info) => info.version)
    : Promise.resolve("dev");

// ---- Pomodoro ----

/** Agenda no Rust os avisos do Pomodoro (substitui os anteriores; vazio cancela). */
export const setPomodoroAlarms = (alarms: { at: number; title: string; body: string }[]) =>
  isTauri() ? invoke<void>("set_pomodoro_alarms", { alarms }) : Promise.resolve();

/** Um aviso do Pomodoro disparou (a fase terminou). */
export function onPomodoroAlarm(handler: () => void): () => void {
  if (!isTauri()) return () => {};
  const unlisten = listen("pomodoro-alarm", handler);
  return () => void unlisten.then((fn) => fn());
}
