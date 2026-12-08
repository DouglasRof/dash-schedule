import { useEffect, useMemo, useRef, useState } from "react";
import { ListChecks, Maximize2, Minus, Plus, X } from "lucide-react";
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
import {
  hideFloatingWindow,
  onFloatingExpanded,
  setFloatingExpanded,
  showMainWindow,
} from "@/services/desktop";
import { useAppStore } from "@/store/appStore";

const TODAY = { kind: "today" } as const;

/**
 * Modo flutuante: uma ilha preta na borda direita da tela que, ao ser clicada,
 * se expande no painel com as tarefas de hoje. Clicar fora (ou Esc) recolhe.
 */
export default function FloatingApp() {
  const load = useAppStore((s) => s.load);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => onFloatingExpanded(setExpanded), []);

  return expanded ? <Panel /> : <Island />;
}

function Island() {
  const today = useToday();
  const tasks = useAppStore((s) => s.tasks);
  const { done, total } = todayProgress(tasks, today);
  const remaining = total - done;

  return (
    <div className="flex h-screen items-center justify-center">
      <button
        type="button"
        onClick={() => void setFloatingExpanded(true)}
        title={remaining > 0 ? `${remaining} pendente(s) hoje` : "Tudo feito hoje"}
        aria-label="Abrir tarefas de hoje"
        className="relative flex size-11 items-center justify-center rounded-2xl bg-black text-white shadow-lg ring-1 ring-white/15 transition-transform hover:scale-105 active:scale-95"
      >
        <ListChecks className="size-5" />
        {remaining > 0 && (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-semibold">
            {remaining > 9 ? "9+" : remaining}
          </span>
        )}
      </button>
    </div>
  );
}

/** Abre deslizando da borda direita. */
function useSlideIn() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // `animate` não existe no ambiente de testes (jsdom)
    ref.current?.animate?.(
      [
        { transform: "translateX(24px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, []);
  return ref;
}

function Panel() {
  const today = useToday();
  const tasks = useAppStore((s) => s.tasks);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const createTask = useAppStore((s) => s.createTask);
  const [title, setTitle] = useState("");
  const ref = useSlideIn();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && void setFloatingExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(() => selectTasks(tasks, TODAY, emptyFilters, today), [tasks, today]);
  const { done, total } = todayProgress(tasks, today);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const iconButton =
    "rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200";

  return (
    <div className="h-screen p-2">
      <div
        ref={ref}
        className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-black/10 dark:bg-neutral-900 dark:ring-white/10"
      >
        <header className="flex items-center gap-1 px-4 pt-4 pb-2">
          <h1 className="flex-1 text-sm font-semibold">
            Hoje
            <span className="ml-2 font-normal text-neutral-400">
              {done}/{total}
            </span>
          </h1>
          <button
            type="button"
            onClick={() => void showMainWindow()}
            title="Voltar para a janela normal"
            aria-label="Abrir janela principal"
            className={iconButton}
          >
            <Maximize2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void setFloatingExpanded(false)}
            title="Recolher para a ilha (Esc)"
            aria-label="Recolher painel"
            className={iconButton}
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => void hideFloatingWindow()}
            title="Sair do modo flutuante (o app continua na bandeja)"
            aria-label="Fechar modo flutuante"
            className={iconButton}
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
    </div>
  );
}
