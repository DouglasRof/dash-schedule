// Atualização automática (GitHub Releases). Só funciona no app instalado de um
// build de release com a chave de assinatura configurada (docs/LANCAMENTO.md).
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { isDesktop } from "./desktop";

export type UpdateCheck =
  | { status: "available"; update: Update; version: string; notes: string }
  | { status: "up-to-date" }
  | { status: "unavailable"; reason: string };

export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!isDesktop()) return { status: "unavailable", reason: "Disponível só no app instalado." };
  try {
    const update = await check();
    if (!update) return { status: "up-to-date" };
    return { status: "available", update, version: update.version, notes: update.body ?? "" };
  } catch (e) {
    // Sem atualizador configurado (desenvolvimento) ou sem internet
    const message = e instanceof Error ? e.message : String(e);
    return {
      status: "unavailable",
      reason: /not.*(configured|initialized|found)|plugin/i.test(message)
        ? "Atualização automática não está ativa nesta versão."
        : "Não foi possível verificar agora (sem internet?).",
    };
  }
}

/** Baixa, instala e reinicia o app. */
export async function installUpdate(update: Update): Promise<void> {
  await update.downloadAndInstall();
  await relaunch();
}

const LAST_CHECK_KEY = "lastUpdateCheck";

/** Verifica no máximo uma vez por dia (ao abrir o app). */
export function shouldAutoCheck(today: string): boolean {
  if (localStorage.getItem(LAST_CHECK_KEY) === today) return false;
  localStorage.setItem(LAST_CHECK_KEY, today);
  return true;
}
