import { Timer } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { formatClock, phaseLabel } from "./pomodoro";
import { usePomodoro } from "./usePomodoro";

/** Tempo do Pomodoro em andamento, em formato pequeno (clique pausa/continua). Some se parado. */
export function PomodoroChip() {
  const { state, left } = usePomodoro();
  const start = useAppStore((s) => s.startPomodoro);
  const pause = useAppStore((s) => s.pausePomodoro);
  if (state.status === "idle") return null;
  const running = state.status === "running";

  return (
    <button
      type="button"
      onClick={() => void (running ? pause() : start())}
      title={`${phaseLabel[state.phase]} · clique para ${running ? "pausar" : "continuar"}`}
      aria-label={`${phaseLabel[state.phase]}: ${formatClock(left)}${running ? "" : " (pausado)"}`}
      className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
        state.phase === "focus"
          ? "bg-accent/10 text-accent"
          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      } ${running ? "" : "opacity-60"}`}
    >
      <Timer className="size-3" />
      {formatClock(left)}
    </button>
  );
}
