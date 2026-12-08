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
