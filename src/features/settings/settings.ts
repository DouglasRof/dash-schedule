// Configurações do app (gravadas no SQLite como chave → JSON).

export type Theme = "system" | "light" | "dark";

export interface Settings {
  theme: Theme;
  /** Opacidade da ilha do modo flutuante (0,4 a 1) */
  islandOpacity: number;
  /** Notificação diária com as tarefas de hoje */
  dailyReminder: boolean;
  /** Notificação em cada horário dos hábitos de saúde */
  healthReminders: boolean;
  /** Pomodoro (minutos) */
  pomodoroFocus: number;
  pomodoroShortBreak: number;
  pomodoroLongBreak: number;
  /** Pausa longa a cada N focos */
  pomodoroLongEvery: number;
}

export const defaultSettings: Settings = {
  theme: "system",
  islandOpacity: 1,
  dailyReminder: true,
  healthReminders: true,
  pomodoroFocus: 25,
  pomodoroShortBreak: 5,
  pomodoroLongBreak: 15,
  pomodoroLongEvery: 4,
};

/** Número inteiro dentro da faixa, ou o padrão. */
const intIn = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : fallback;

/** Lê o que veio do banco, caindo no padrão para valores ausentes ou inválidos. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const theme = raw.theme;
  const opacity = raw.islandOpacity;
  return {
    theme:
      theme === "light" || theme === "dark" || theme === "system" ? theme : defaultSettings.theme,
    islandOpacity:
      typeof opacity === "number" && opacity >= 0.4 && opacity <= 1
        ? opacity
        : defaultSettings.islandOpacity,
    dailyReminder:
      typeof raw.dailyReminder === "boolean" ? raw.dailyReminder : defaultSettings.dailyReminder,
    healthReminders:
      typeof raw.healthReminders === "boolean"
        ? raw.healthReminders
        : defaultSettings.healthReminders,
    pomodoroFocus: intIn(raw.pomodoroFocus, 1, 180, defaultSettings.pomodoroFocus),
    pomodoroShortBreak: intIn(raw.pomodoroShortBreak, 1, 60, defaultSettings.pomodoroShortBreak),
    pomodoroLongBreak: intIn(raw.pomodoroLongBreak, 1, 120, defaultSettings.pomodoroLongBreak),
    pomodoroLongEvery: intIn(raw.pomodoroLongEvery, 2, 12, defaultSettings.pomodoroLongEvery),
  };
}

/** Cópia do tema no localStorage: aplicado antes do React carregar (sem "piscar" claro). */
export const THEME_CACHE_KEY = "theme";
