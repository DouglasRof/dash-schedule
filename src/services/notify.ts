import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { isDesktop } from "./desktop";

/** Notificação do Windows (pede permissão na primeira vez). No navegador, não faz nada. */
export async function notify(title: string, body?: string): Promise<void> {
  if (!isDesktop()) return;
  let granted = await isPermissionGranted();
  if (!granted) granted = (await requestPermission()) === "granted";
  if (granted) sendNotification({ title, body });
}
