import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorToast } from "./ErrorToast";
import { ShortcutHelp } from "./ShortcutHelp";
import { UpdateBanner } from "./UpdateBanner";
import { Sidebar } from "./Sidebar";
import { FilterBar } from "@/features/tasks/FilterBar";
import { QuickAdd } from "@/features/tasks/QuickAdd";
import { TaskDetail } from "@/features/tasks/TaskDetail";
import { TaskList } from "@/features/tasks/TaskList";
import { ProgressBar } from "@/components/ProgressBar";
import { HealthTasks } from "@/features/health/HealthTasks";
import { activeSlots } from "@/features/health/schedule";
import { HealthView } from "@/features/health/HealthView";
import { ImportExportView } from "@/features/io/ImportExportView";
import { SettingsView } from "@/features/settings/SettingsView";
import { RoutinesView } from "@/features/routines/RoutinesView";
import { StatsView } from "@/features/stats/StatsView";
import {
  countOpen,
  isDone,
  isMissedRoutine,
  isTaskView,
  selectTasks,
  todayProgress,
  type View,
} from "@/features/tasks/selectors";
import { useDailyReminder } from "@/hooks/useDailyReminder";
import { useHealthReminders } from "@/hooks/useHealthReminders";
import { useNow } from "@/hooks/useNow";
import { useTheme } from "@/hooks/useTheme";
import { useToday } from "@/hooks/useToday";
import { alarms as pomodoroAlarms, configFrom } from "@/features/pomodoro/pomodoro";
import { onFocusQuickAdd, onPomodoroAlarm, setPomodoroAlarms } from "@/services/desktop";
import { appStore } from "@/store/appStore";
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
    case "health":
      return "Saúde";
    case "settings":
      return "Configurações";
  }
}

/** Ctrl+1…7: telas na ordem da barra lateral. */
const VIEW_SHORTCUTS: Record<string, View> = {
  "1": { kind: "today" },
  "2": { kind: "upcoming" },
  "3": { kind: "all" },
  "4": { kind: "completed" },
  "5": { kind: "health" },
  "6": { kind: "routines" },
  "7": { kind: "stats" },
  ",": { kind: "settings" },
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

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
    case "health":
      return "Água, remédios e outros hábitos com horário";
    case "settings":
      return "Aparência, notificações e atalhos";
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
  const now = useNow();
  const load = useAppStore((s) => s.load);
  const materializeRoutines = useAppStore((s) => s.materializeRoutines);
  const loaded = useAppStore((s) => s.loaded);
  const view = useAppStore((s) => s.view);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const selectedTask = useAppStore((s) => s.tasks.find((t) => t.id === s.selectedTaskId));
  const selectTask = useAppStore((s) => s.selectTask);
  const setView = useAppStore((s) => s.setView);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const filters = useAppStore((s) => s.filters);
  const settings = useAppStore((s) => s.settings);
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const quickAddRef = useRef<HTMLInputElement>(null);
  const [showHelp, setShowHelp] = useState(false);

  useTheme(settings.theme);

  useEffect(() => {
    void load();
  }, [load]);

  // Tarefas de hoje das rotinas: ao abrir e na virada do dia
  useEffect(() => {
    if (loaded) void materializeRoutines(today);
  }, [loaded, today, materializeRoutines]);

  // Pomodoro: esta janela grava as viradas de fase (a flutuante só mostra).
  // A cada segundo, e na hora em que o aviso do Rust dispara.
  const tickPomodoro = useAppStore((s) => s.tickPomodoro);
  const pomodoroRunning = useAppStore((s) => s.pomodoro.status === "running");
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = setInterval(() => void tickPomodoro(), 1000);
    return () => clearInterval(id);
  }, [pomodoroRunning, tickPomodoro]);
  useEffect(() => onPomodoroAlarm(() => void tickPomodoro()), [tickPomodoro]);
  // Ao abrir o app (os avisos agendados não sobrevivem a um reinício)
  useEffect(() => {
    if (!loaded) return;
    const { pomodoro, settings: current } = appStore.getState();
    void setPomodoroAlarms(pomodoroAlarms(pomodoro, configFrom(current)));
  }, [loaded]);

  useDailyReminder(tasks, today, loaded, settings.dailyReminder);
  useHealthReminders(habits, doses, today, now, loaded && settings.healthReminders);

  // Tarefas na ordem da lista, para navegar com as setas
  const visible = useMemo(
    () => (isTaskView(view) ? selectTasks(tasks, view, filters, today) : []),
    [tasks, view, filters, today],
  );

  // Bandeja ou Ctrl+Alt+Y: janela aberta com o cursor no campo de nova tarefa
  useEffect(() => onFocusQuickAdd(() => quickAddRef.current?.focus()), []);

  // Atalhos de teclado (lista completa em features/settings/shortcuts.ts)
  const selectedId = selectedTask?.id ?? null;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (ctrl && key === "n") {
        e.preventDefault();
        if (!isTaskView(view)) setView({ kind: "today" });
        requestAnimationFrame(() => quickAddRef.current?.focus());
      } else if (ctrl && key === "f") {
        e.preventDefault();
        if (!isTaskView(view)) setView({ kind: "all" });
        requestAnimationFrame(() =>
          document.querySelector<HTMLInputElement>('[aria-label="Buscar tarefas"]')?.focus(),
        );
      } else if (ctrl && VIEW_SHORTCUTS[key] && !e.altKey) {
        e.preventDefault();
        setView(VIEW_SHORTCUTS[key]);
      } else if (e.key === "Escape") {
        if (isTyping(e.target)) (e.target as HTMLElement).blur();
        else selectTask(null);
      } else if (isTyping(e.target) || ctrl || e.altKey) {
        return;
      } else if (e.key === "?") {
        setShowHelp(true);
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (visible.length === 0) return;
        e.preventDefault();
        const index = visible.findIndex((t) => t.id === selectedId);
        const next =
          index === -1
            ? e.key === "ArrowDown"
              ? 0
              : visible.length - 1
            : Math.min(visible.length - 1, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)));
        selectTask(visible[next].id);
        document
          .querySelector(`[data-task-id="${visible[next].id}"]`)
          ?.scrollIntoView({ block: "nearest" });
      } else if (e.key === " " && selectedId !== null) {
        e.preventDefault();
        void toggleTask(selectedId);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, visible, selectedId, selectTask, setView, toggleTask]);

  const open = countOpen(tasks, view, today);
  const progress = headerProgress(view, tasks, today);

  return (
    <div className="flex h-screen">
      <Sidebar today={today} />

      <main className="flex min-w-0 flex-1 flex-col">
        <UpdateBanner today={today} />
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
              {loaded && view.kind === "today" && <HealthTasks today={today} now={now} />}
              {loaded && (
                <TaskList
                  today={today}
                  // Com tarefas de saúde na tela, "Nada para hoje" não faz sentido
                  hideEmpty={
                    view.kind === "today" && activeSlots(habits, doses, today, now).length > 0
                  }
                />
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto px-8 pb-8">
            {loaded && view.kind === "routines" && <RoutinesView today={today} />}
            {loaded && view.kind === "stats" && <StatsView today={today} />}
            {loaded && view.kind === "io" && <ImportExportView today={today} />}
            {loaded && view.kind === "health" && <HealthView today={today} now={now} />}
            {loaded && view.kind === "settings" && <SettingsView />}
          </div>
        )}
      </main>

      {selectedTask && <TaskDetail key={selectedTask.id} task={selectedTask} />}
      {showHelp && <ShortcutHelp onClose={() => setShowHelp(false)} />}
      <ErrorToast />
    </div>
  );
}
