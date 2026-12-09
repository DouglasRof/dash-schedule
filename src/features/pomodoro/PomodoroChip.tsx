import { Pause, Play } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { formatClock, phaseLabel } from "./pomodoro";
import { usePomodoro } from "./usePomodoro";

/**
 * Pomodoro em formato pequeno: o tempo e um clique para iniciar, pausar ou
 * continuar. Com `showWhenIdle`, aparece também parado (painel flutuante);
 * sem ele, só enquanto há um foco/pausa em andamento (detalhes da tarefa).
 */
export function PomodoroChip({ showWhenIdle = false }: { showWhenIdle?: boolean }) {
  const { state, left } = usePomodoro();
  const start = useAppStore((s) => s.startPomodoro);
  const pause = useAppStore((s) => s.pausePomodoro);
  if (state.status === "idle" && !showWhenIdle) return null;

  const running = state.status === "running";
  const action = running ? "Pausar" : state.status === "paused" ? "Continuar" : "Iniciar";
  const Icon = running ? Pause : Play;

  return (
    <button
      type="button"
      onClick={() => void (running ? pause() : start())}
      title={`${phaseLabel[state.phase]} · ${action.toLowerCase()} o Pomodoro`}
      aria-label={`${action} Pomodoro (${phaseLabel[state.phase]}, ${formatClock(left)})`}
      className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums transition-colors ${
        state.status === "idle"
          ? "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
          : state.phase === "focus"
            ? "bg-accent/10 text-accent hover:bg-accent/20"
            : "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400"
      } ${state.status === "paused" ? "opacity-70" : ""}`}
    >
      <Icon className="size-3" />
      {formatClock(left)}
    </button>
  );
}
