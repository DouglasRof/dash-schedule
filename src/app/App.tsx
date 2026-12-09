import { useEffect, useRef } from "react";
import { ErrorToast } from "./ErrorToast";
import { Sidebar } from "./Sidebar";
import { FilterBar } from "@/features/tasks/FilterBar";
import { QuickAdd } from "@/features/tasks/QuickAdd";
import { TaskDetail } from "@/features/tasks/TaskDetail";
import { TaskList } from "@/features/tasks/TaskList";
import { ProgressBar } from "@/components/ProgressBar";
import { ImportExportView } from "@/features/io/ImportExportView";
import { RoutinesView } from "@/features/routines/RoutinesView";
import { StatsView } from "@/features/stats/StatsView";
import {
  countOpen,
  isDone,
  isMissedRoutine,
  isTaskView,
  todayProgress,
  type View,
} from "@/features/tasks/selectors";
import { useDailyReminder } from "@/hooks/useDailyReminder";
import { useToday } from "@/hooks/useToday";
import { onFocusQuickAdd } from "@/services/desktop";
import { useAppStore } from "@/store/appStore";
import type { Project, Task } from "@/types";
import { parseISODate } from "@/utils/date";

const fullDate = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

function viewTitle(view: View, projects: Project[]): string {
  switch (view.kind) {
    case "today":
      return "Hoje";
    case "upcoming":
      return "Próximas";
    case "all":
      return "Todas as tarefas";
    case "completed":
      return "Concluídas";
    case "project":
      return projects.find((p) => p.id === view.projectId)?.name ?? "Projeto";
    case "routines":
      return "Rotinas";
    case "stats":
      return "Estatísticas";
    case "io":
      return "Importar e exportar";
  }
}

/** Barra de progresso do cabeçalho: do dia (Hoje) ou do projeto. */
function headerProgress(view: View, tasks: Task[], today: string) {
  if (view.kind === "today") return todayProgress(tasks, today);
  if (view.kind === "project") {
    const own = tasks.filter((t) => t.projectId === view.projectId && !isMissedRoutine(t, today));
    return { done: own.filter(isDone).length, total: own.length };
  }
  return null;
}

function subtitle(view: View, open: number, progress: { done: number; total: number } | null) {
  switch (view.kind) {
    case "completed":
      return "Histórico";
    case "routines":
      return "Tarefas que se repetem nos dias escolhidos";
    case "stats":
      return "Seu ritmo nos últimos dias";
    case "io":
      return "Traga tarefas de planilhas e listas, ou faça um backup";
    case "today":
      if (progress && progress.total > 0) {
        return `${progress.done} de ${progress.total} concluídas hoje`;
      }
      return "Nada para hoje";
    default:
      return open === 1 ? "1 tarefa aberta" : `${open} tarefas abertas`;
  }
}

export default function App() {
  const today = useToday();
  const load = useAppStore((s) => s.load);
  const materializeRoutines = useAppStore((s) => s.materializeRoutines);
  const loaded = useAppStore((s) => s.loaded);
  const view = useAppStore((s) => s.view);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const selectedTask = useAppStore((s) => s.tasks.find((t) => t.id === s.selectedTaskId));
  const selectTask = useAppStore((s) => s.selectTask);
  const quickAddRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void load();
  }, [load]);

  // Tarefas de hoje das rotinas: ao abrir e na virada do dia
  useEffect(() => {
    if (loaded) void materializeRoutines(today);
  }, [loaded, today, materializeRoutines]);

  useDailyReminder(tasks, today, loaded);

  // Bandeja ou Ctrl+Alt+Y: janela aberta com o cursor no campo de nova tarefa
  useEffect(() => onFocusQuickAdd(() => quickAddRef.current?.focus()), []);

  // Atalhos: Ctrl+N foca a adição rápida; Esc fecha o painel de detalhes
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        quickAddRef.current?.focus();
      } else if (e.key === "Escape") {
        selectTask(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectTask]);

  const open = countOpen(tasks, view, today);
  const progress = headerProgress(view, tasks, today);

  return (
    <div className="flex h-screen">
      <Sidebar today={today} />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="px-8 pt-8 pb-4">
          <h2 className="text-2xl font-semibold tracking-tight">{viewTitle(view, projects)}</h2>
          <p className="mt-1 text-sm text-neutral-500 first-letter:uppercase">
            {view.kind === "today" && `${fullDate.format(parseISODate(today))} · `}
            {subtitle(view, open, progress)}
          </p>
          {progress && progress.total > 0 && (
            <ProgressBar
              className="mt-3 max-w-md"
              done={progress.done}
              total={progress.total}
              label={view.kind === "today" ? "Progresso do dia" : "Progresso do projeto"}
            />
          )}
        </header>

        {isTaskView(view) ? (
          <>
            <div className="flex flex-col gap-3 px-8 pb-3">
              <QuickAdd ref={quickAddRef} today={today} />
              <FilterBar />
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-8">
              {loaded && <TaskList today={today} />}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto px-8 pb-8">
            {loaded && view.kind === "routines" && <RoutinesView today={today} />}
            {loaded && view.kind === "stats" && <StatsView today={today} />}
            {loaded && view.kind === "io" && <ImportExportView today={today} />}
          </div>
        )}
      </main>

      {selectedTask && <TaskDetail key={selectedTask.id} task={selectedTask} />}
      <ErrorToast />
    </div>
  );
}
