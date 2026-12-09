// Pomodoro: ciclos de foco e pausa. Lógica pura (sem relógio, sem React):
// o estado guarda quando a fase termina (`endsAt`), e o tempo restante é sempre
// calculado a partir de "agora". Assim as duas janelas mostram o mesmo tempo e
// nada se perde se o app ficar um tempo sem atualizar a tela.
import type { Settings } from "@/features/settings/settings";
import { toISODate } from "@/utils/date";

export type Phase = "focus" | "short" | "long";
export type Status = "idle" | "running" | "paused";

export interface PomodoroState {
  phase: Phase;
  status: Status;
  /** Quando a fase em andamento termina (ms desde 1970), se rodando */
  endsAt: number | null;
  /** Tempo que faltava ao pausar (ms) */
  remainingMs: number | null;
  /** Focos concluídos na sequência atual (para saber quando é a pausa longa) */
  cycle: number;
  /** Tarefa em foco, se houver */
  taskId: number | null;
}

export interface PomodoroConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  /** Pausa longa a cada N focos */
  longBreakEvery: number;
}

export const defaultConfig: PomodoroConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
};

export const configFrom = (s: Settings): PomodoroConfig => ({
  focusMinutes: s.pomodoroFocus,
  shortBreakMinutes: s.pomodoroShortBreak,
  longBreakMinutes: s.pomodoroLongBreak,
  longBreakEvery: s.pomodoroLongEvery,
});

export const initialState: PomodoroState = {
  phase: "focus",
  status: "idle",
  endsAt: null,
  remainingMs: null,
  cycle: 0,
  taskId: null,
};

export const phaseLabel: Record<Phase, string> = {
  focus: "Foco",
  short: "Pausa curta",
  long: "Pausa longa",
};

const MINUTE = 60_000;

export function durationMs(phase: Phase, cfg: PomodoroConfig): number {
  const minutes =
    phase === "focus"
      ? cfg.focusMinutes
      : phase === "short"
        ? cfg.shortBreakMinutes
        : cfg.longBreakMinutes;
  return minutes * MINUTE;
}

/** Pausa que vem depois de um foco, dado quantos focos já foram concluídos. */
const breakAfter = (cycle: number, cfg: PomodoroConfig): Phase =>
  cycle > 0 && cycle % cfg.longBreakEvery === 0 ? "long" : "short";

export function remaining(state: PomodoroState, now: number, cfg: PomodoroConfig): number {
  if (state.status === "running" && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  if (state.status === "paused" && state.remainingMs !== null) return state.remainingMs;
  return durationMs(state.phase, cfg);
}

/** Iniciar (ou continuar, se pausado). Com `taskId`, começa um foco nessa tarefa. */
export function start(
  state: PomodoroState,
  now: number,
  cfg: PomodoroConfig,
  taskId?: number | null,
): PomodoroState {
  if (taskId !== undefined && taskId !== state.taskId) {
    // Trocar de tarefa recomeça um foco do zero
    return {
      ...state,
      phase: "focus",
      status: "running",
      endsAt: now + durationMs("focus", cfg),
      remainingMs: null,
      taskId,
    };
  }
  if (state.status === "running") return state;
  const left =
    state.status === "paused" && state.remainingMs !== null
      ? state.remainingMs
      : durationMs(state.phase, cfg);
  return { ...state, status: "running", endsAt: now + left, remainingMs: null };
}

export function pause(state: PomodoroState, now: number, cfg: PomodoroConfig): PomodoroState {
  if (state.status !== "running") return state;
  return { ...state, status: "paused", endsAt: null, remainingMs: remaining(state, now, cfg) };
}

/** Volta ao início de um foco, parado (mantém a tarefa e a sequência). */
export const reset = (state: PomodoroState): PomodoroState => ({
  ...state,
  phase: "focus",
  status: "idle",
  endsAt: null,
  remainingMs: null,
});

export interface Advance {
  state: PomodoroState;
  /** Datas (YYYY-MM-DD) dos focos concluídos nesta passagem */
  completedFocus: string[];
}

/**
 * Aplica as fases que já terminaram até `now`: foco concluído → a pausa começa
 * sozinha (a partir do fim do foco); pausa concluída → foco parado, esperando.
 */
export function advance(state: PomodoroState, now: number, cfg: PomodoroConfig): Advance {
  let s = state;
  const completedFocus: string[] = [];
  while (s.status === "running" && s.endsAt !== null && s.endsAt <= now) {
    const endedAt = s.endsAt;
    if (s.phase === "focus") {
      completedFocus.push(toISODate(new Date(endedAt)));
      const cycle = s.cycle + 1;
      const next = breakAfter(cycle, cfg);
      s = { ...s, phase: next, cycle, endsAt: endedAt + durationMs(next, cfg) };
    } else {
      // Depois da pausa longa a sequência recomeça
      s = { ...reset(s), cycle: s.phase === "long" ? 0 : s.cycle };
    }
  }
  return { state: s, completedFocus };
}

/** Pular a fase atual: foco → pausa (rodando); pausa → foco parado. Não conta o foco pulado. */
export function skip(state: PomodoroState, now: number, cfg: PomodoroConfig): PomodoroState {
  if (state.phase === "focus") {
    const next = breakAfter(state.cycle + 1, cfg);
    return {
      ...state,
      phase: next,
      status: "running",
      endsAt: now + durationMs(next, cfg),
      remainingMs: null,
    };
  }
  return { ...reset(state), cycle: state.phase === "long" ? 0 : state.cycle };
}

export interface Alarm {
  /** ms desde 1970 */
  at: number;
  title: string;
  body: string;
}

const minutesText = (ms: number) => `${Math.round(ms / MINUTE)} min`;

/**
 * Avisos a agendar para o estado atual: o fim do foco e, já em seguida, o fim da
 * pausa que começa sozinha; ou só o fim da pausa em andamento.
 */
export function alarms(state: PomodoroState, cfg: PomodoroConfig): Alarm[] {
  if (state.status !== "running" || state.endsAt === null) return [];
  const breakEnd = (at: number): Alarm => ({
    at,
    title: "Pausa terminada",
    body: "Bora para o próximo foco?",
  });
  if (state.phase === "focus") {
    const next = breakAfter(state.cycle + 1, cfg);
    const pauseMs = durationMs(next, cfg);
    return [
      {
        at: state.endsAt,
        title: "Foco concluído! 🍅",
        body: `Hora da ${next === "long" ? "pausa longa" : "pausa"} (${minutesText(pauseMs)}).`,
      },
      breakEnd(state.endsAt + pauseMs),
    ];
  }
  return [breakEnd(state.endsAt)];
}

/** "24:59" */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Valida o que veio das configurações gravadas. */
export function parseState(raw: unknown): PomodoroState {
  if (!raw || typeof raw !== "object") return initialState;
  const r = raw as Record<string, unknown>;
  const phase =
    r.phase === "focus" || r.phase === "short" || r.phase === "long" ? r.phase : "focus";
  const status =
    r.status === "running" || r.status === "paused" || r.status === "idle" ? r.status : "idle";
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    phase,
    status,
    endsAt: status === "running" ? num(r.endsAt) : null,
    remainingMs: status === "paused" ? num(r.remainingMs) : null,
    cycle: Math.max(0, Math.floor(num(r.cycle) ?? 0)),
    taskId: num(r.taskId),
  };
}

/** Focos concluídos por dia (guarda só os últimos 60 dias). */
export type History = Record<string, number>;

export function parseHistory(raw: unknown): History {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      ([date, n]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && typeof n === "number" && n > 0,
    ),
  ) as History;
}

export function addToHistory(history: History, dates: string[], today: string): History {
  const next = { ...history };
  for (const d of dates) next[d] = (next[d] ?? 0) + 1;
  const cutoff = toISODate(new Date(new Date(`${today}T12:00:00`).getTime() - 60 * 86_400_000));
  for (const d of Object.keys(next)) if (d < cutoff) delete next[d];
  return next;
}
