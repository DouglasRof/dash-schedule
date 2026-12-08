import { useEffect, useMemo, useState } from "react";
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
import { hideFloatingWindow, showMainWindow } from "@/services/desktop";
import { useAppStore } from "@/store/appStore";

const TODAY = { kind: "today" } as const;

/** Janela flutuante: compacta, sempre no topo, só com as tarefas de hoje. */
export default function FloatingApp() {
  const today = useToday();
  const load = useAppStore((s) => s.load);
  const tasks = useAppStore((s) => s.tasks);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const createTask = useAppStore((s) => s.createTask);
  const [title, setTitle] = useState("");

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => selectTasks(tasks, TODAY, emptyFilters, today), [tasks, today]);
  const { done, total } = todayProgress(tasks, today);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div className="flex h-screen flex-col overflow-hidden border border-neutral-200 dark:border-neutral-800">
      <header data-tauri-drag-region className="flex cursor-move items-center gap-2 px-3 pt-3 pb-2">
        <h1 data-tauri-drag-region className="flex-1 text-sm font-semibold">
          Hoje
          <span data-tauri-drag-region className="ml-2 font-normal text-neutral-400">
            {done}/{total}
          </span>
        </h1>
        <button
          type="button"
          onClick={() => void showMainWindow()}
          aria-label="Abrir janela principal"
          className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <Maximize2 className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void hideFloatingWindow()}
          aria-label="Fechar janela flutuante"
          className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="px-3 pb-2">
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

      <ul className="flex-1 overflow-y-auto px-1.5" aria-label="Tarefas de hoje">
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
        className="flex items-center gap-2 border-t border-neutral-200 px-3 py-2 dark:border-neutral-800"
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
