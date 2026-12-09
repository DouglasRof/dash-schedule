import { useEffect } from "react";
import { THEME_CACHE_KEY, type Theme } from "@/features/settings/settings";

const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");

/** Aplica o tema no <html>. "system" segue o Windows (e muda junto com ele). */
export function applyTheme(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && Boolean(media()?.matches));
  document.documentElement.classList.toggle("dark", dark);
}

/** Antes do React carregar, usa a cópia do tema salva (evita piscar claro no tema escuro). */
export function applyCachedTheme() {
  const cached = localStorage.getItem(THEME_CACHE_KEY);
  applyTheme(cached === "light" || cached === "dark" ? cached : "system");
}

export function useTheme(theme: Theme) {
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const query = media();
    const onChange = () => applyTheme("system");
    query?.addEventListener("change", onChange);
    return () => query?.removeEventListener("change", onChange);
  }, [theme]);
}
