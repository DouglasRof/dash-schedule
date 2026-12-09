import { Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { formatClock, phaseLabel } from "./pomodoro";
import { usePomodoro } from "./usePomodoro";

const iconButton =
  "rounded-md p-1 text-neutral-500 hover:bg-neutral-200/60 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200";

/** Cronômetro Pomodoro compacto (barra lateral). */
export function PomodoroWidget() {
  const { state, left, progress, doneToday } = usePomodoro();
  const task = useAppStore((s) => s.tasks.find((t) => t.id === state.taskId));
  const start = useAppStore((s) => s.startPomodoro);
  const pause = useAppStore((s) => s.pausePomodoro);
  const reset = useAppStore((s) => s.resetPomodoro);
  const skip = useAppStore((s) => s.skipPomodoro);
  const running = state.status === "running";
  const isBreak = state.phase !== "focus";

  return (
    <section
      aria-label="Pomodoro"
      className="rounded-lg border border-neutral-200 px-3 py-2.5 dark:border-neutral-800"
    >
      <div className="flex items-center gap-1.5 text-xs text-neutral-500">
        <Timer className={`size-3.5 ${isBreak ? "text-emerald-500" : "text-accent"}`} />
        <span className="truncate">
          {phaseLabel[state.phase]}
          {task && !isBreak && ` · ${task.title}`}
        </span>
        <span className="ml-auto shrink-0" title="Focos concluídos hoje">
          🍅 {doneToday}
        </span>
      </div>
      <div className="mt-1 flex items-center">
        <span
          className={`flex-1 text-2xl font-semibold tabular-nums ${state.status === "idle" ? "text-neutral-400" : ""}`}
          aria-live="off"
        >
          {formatClock(left)}
        </span>
        <button
          type="button"
          onClick={() => void (running ? pause() : start())}
          aria-label={
            running
              ? "Pausar Pomodoro"
              : state.status === "paused"
                ? "Continuar Pomodoro"
                : "Iniciar Pomodoro"
          }
          className={iconButton}
        >
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <button
          type="button"
          onClick={() => void skip()}
          aria-label="Pular fase"
          title="Pular fase"
          className={iconButton}
        >
          <SkipForward className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => void reset()}
          aria-label="Reiniciar Pomodoro"
          title="Reiniciar"
          className={iconButton}
        >
          <RotateCcw className="size-4" />
        </button>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${isBreak ? "bg-emerald-500" : "bg-accent-chart"}`}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
    </section>
  );
}
