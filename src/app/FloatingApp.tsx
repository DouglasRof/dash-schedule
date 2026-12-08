import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Plus, X } from "lucide-react";
import { Checkbox } from "@/components/Checkbox";
import { priorityColor } from "@/features/tasks/priority";
import {
  emptyFilters,
  isDone,
  isOverdue,
  selectTasks,
  todayProgress,
} from "@/features/tasks/selectors";
import { useToday } from "@/hooks/useToday";
import { hideFloatingWindow, showMainWindow, toggleFloatingWindow } from "@/services/desktop";
import { useAppStore } from "@/store/appStore";

const TODAY = { kind: "today" } as const;

/** Desliza o painel de baixo para cima cada vez que ele aparece. */
function useSlideIn() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const play = () =>
      // `animate` não existe no ambiente de testes (jsdom)
      ref.current?.animate?.(
        [
          { transform: "translateY(24px)", opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    play();
    // O painel é escondido e mostrado de novo: cada vez que ganha foco, anima
    window.addEventListener("focus", play);
    return () => window.removeEventListener("focus", play);
  }, []);
  return ref;
}

/**
 * Painel rápido: abre no canto da barra de tarefas, perto do relógio, com as
 * tarefas e o progresso do dia. Recolhe sozinho ao clicar fora.
 */
export default function FloatingApp() {
  const today = useToday();
  const load = useAppStore((s) => s.load);
  const tasks = useAppStore((s) => s.tasks);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const createTask = useAppStore((s) => s.createTask);
  const [title, setTitle] = useState("");
  const panelRef = useSlideIn();

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    // Esc recolhe o painel para o botão da barra de tarefas (como clicar fora)
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && void toggleFloatingWindow();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(() => selectTasks(tasks, TODAY, emptyFilters, today), [tasks, today]);
  const { done, total } = todayProgress(tasks, today);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div
      ref={panelRef}
      className="flex h-screen flex-col overflow-hidden border border-neutral-200 dark:border-neutral-800"
    >
      <header className="flex items-center gap-2 px-4 pt-4 pb-2">
        <h1 className="flex-1 text-sm font-semibold">
          Hoje
          <span className="ml-2 font-normal text-neutral-400">
            {done}/{total}
          </span>
        </h1>
        <button
          type="button"
          onClick={() => void showMainWindow()}
          title="Abrir o Task App"
          aria-label="Abrir janela principal"
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
        >
          <Maximize2 className="size-3.5" />
          Abrir app
        </button>
        <button
          type="button"
          onClick={() => void hideFloatingWindow()}
          title="Fechar (o app continua na bandeja)"
          aria-label="Fechar painel"
          className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="px-4 pb-3">
        <div
          role="progressbar"
          aria-label="Progresso do dia"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700"
        >
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <ul className="flex-1 overflow-y-auto px-2.5" aria-label="Tarefas de hoje">
        {visible.length === 0 && (
          <li className="py-10 text-center text-xs text-neutral-400">Nada para hoje 🎉</li>
        )}
        {visible.map((task) => (
          <li key={task.id} className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5">
            <Checkbox
              checked={isDone(task)}
              onChange={() => void toggleTask(task.id)}
              label={isDone(task) ? `Reabrir "${task.title}"` : `Concluir "${task.title}"`}
              color={priorityColor(task.priority)}
            />
            <span
              className={`truncate text-sm ${
                isDone(task)
                  ? "text-neutral-400 line-through"
                  : isOverdue(task, today)
                    ? "text-red-500"
                    : ""
              }`}
            >
              {task.title}
            </span>
          </li>
        ))}
      </ul>

      <form
        className="flex items-center gap-2 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          if (await createTask({ title, dueDate: today })) setTitle("");
        }}
      >
        <Plus className="size-3.5 text-neutral-400" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Adicionar para hoje"
          aria-label="Nova tarefa"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
      </form>
    </div>
  );
}
