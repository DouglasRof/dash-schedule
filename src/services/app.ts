import { invoke } from "@tauri-apps/api/core";

export interface AppInfo {
  name: string;
  version: string;
}

/** Busca nome e versão do app no backend (Rust). */
export function getAppInfo(): Promise<AppInfo> {
  return invoke<AppInfo>("app_info");
}
