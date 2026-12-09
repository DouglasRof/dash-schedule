import { useMemo } from "react";
import { useClockMs } from "@/hooks/useClockMs";
import { useAppStore } from "@/store/appStore";
import { todayISO } from "@/utils/date";
import { advance, configFrom, durationMs, remaining } from "./pomodoro";

/**
 * Estado do Pomodoro para mostrar na tela, já com as fases que terminaram
 * aplicadas (sem gravar: quem grava é a janela principal, em `tickPomodoro`).
 */
export function usePomodoro() {
  const stored = useAppStore((s) => s.pomodoro);
  const settings = useAppStore((s) => s.settings);
  const history = useAppStore((s) => s.pomodoroHistory);
  const now = useClockMs(stored.status === "running");
  const cfg = useMemo(() => configFrom(settings), [settings]);
  const { state } = advance(stored, now, cfg);
  const left = remaining(state, now, cfg);
  const total = durationMs(state.phase, cfg);
  return {
    state,
    left,
    progress: total === 0 ? 0 : 1 - left / total,
    doneToday: history[todayISO()] ?? 0,
  };
}
