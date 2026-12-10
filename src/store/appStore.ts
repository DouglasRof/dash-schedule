import { createStore, useStore } from "zustand";
import { defaultBackend, type Backend } from "@/services/backend";
import { emptyFilters, type TaskFilters, type View } from "@/features/tasks/selectors";
import { addDays, todayISO } from "@/utils/date";
import {
  defaultSettings,
  parseSettings,
  THEME_CACHE_KEY,
  type Settings,
} from "@/features/settings/settings";
import type { ImportPayload, ImportResult } from "@/features/io/types";
import * as pomodoro from "@/features/pomodoro/pomodoro";
import { setPomodoroAlarms } from "@/services/desktop";
import type {
  ChecklistItemPatch,
  HealthDose,
  HealthHabit,
  HealthHabitInput,
  Project,
  ProjectInput,
  Routine,
  RoutineInput,
  Tag,
  TagInput,
  Task,
  TaskInput,
} from "@/types";

export interface AppState {
  projects: Project[];
  tags: Tag[];
  tasks: Task[];
  routines: Routine[];
  habits: HealthHabit[];
  /** Horários de saúde feitos nos últimos 30 dias */
  doses: HealthDose[];
  settings: Settings;
  pomodoro: pomodoro.PomodoroState;
  /** Focos concluídos por dia */
  pomodoroHistory: pomodoro.History;
  /** Anotações rápidas do painel flutuante */
  notes: string;
  loaded: boolean;
  error: string | null;

  view: View;
  filters: TaskFilters;
  /** Texto colado (várias linhas) no campo de nova tarefa, esperando a tela de importação. */
  pendingImportText: string | null;
  selectedTaskId: number | null;

  load(): Promise<void>;
  setView(view: View): void;
  setFilters(filters: Partial<TaskFilters>): void;
  selectTask(id: number | null): void;
  clearError(): void;

  createTask(input: TaskInput): Promise<Task | undefined>;
  /** Altera só os campos informados; o resto é mantido. */
  updateTask(id: number, changes: Partial<TaskInput>): Promise<void>;
  toggleTask(id: number): Promise<void>;
  deleteTask(id: number): Promise<void>;

  addChecklistItem(taskId: number, title: string): Promise<void>;
  updateChecklistItem(taskId: number, itemId: number, patch: ChecklistItemPatch): Promise<void>;
  deleteChecklistItem(taskId: number, itemId: number): Promise<void>;

  createProject(input: ProjectInput): Promise<Project | undefined>;
  updateProject(id: number, input: ProjectInput): Promise<void>;
  deleteProject(id: number): Promise<void>;

  createTag(input: TagInput): Promise<Tag | undefined>;
  deleteTag(id: number): Promise<void>;

  /** Cria as tarefas de hoje das rotinas (ao abrir o app e na virada do dia). */
  materializeRoutines(today: string): Promise<void>;
  createRoutine(input: RoutineInput): Promise<Routine | undefined>;
  updateRoutine(id: number, input: RoutineInput): Promise<void>;
  toggleRoutine(id: number): Promise<void>;
  deleteRoutine(id: number): Promise<void>;

  createHabit(input: HealthHabitInput): Promise<HealthHabit | undefined>;
  updateHabit(id: number, input: HealthHabitInput): Promise<void>;
  toggleHabit(id: number): Promise<void>;
  deleteHabit(id: number): Promise<void>;
  /** Marca ou desmarca um horário de saúde. */
  toggleDose(habitId: number, date: string, time: string): Promise<void>;

  updateSettings(changes: Partial<Settings>): Promise<void>;

  /** Iniciar/continuar; com `taskId`, foca nessa tarefa. */
  startPomodoro(taskId?: number | null): Promise<void>;
  pausePomodoro(): Promise<void>;
  resetPomodoro(): Promise<void>;
  skipPomodoro(): Promise<void>;
  /** Aplica as fases que já terminaram (chamado pela janela principal). */
  tickPomodoro(now?: number): Promise<void>;

  saveNotes(text: string): Promise<void>;

  importData(payload: ImportPayload): Promise<ImportResult | undefined>;
  /** Abre a tela de importação já com esse texto. */
  importPastedText(text: string): void;
  clearPendingImportText(): void;
}

/** Limite das anotações rápidas (caracteres). */
export const MAX_NOTES_LENGTH = 20_000;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function toTaskInput(task: Task): TaskInput {
  return {
    title: task.title,
    description: task.description,
    priority: task.priority,
    dueDate: task.dueDate,
    projectId: task.projectId,
    tagIds: task.tagIds,
  };
}

export function createAppStore(backend: Backend) {
  const store = createStore<AppState>()((set, get) => {
    /** Executa uma operação; em caso de erro, guarda a mensagem para a UI mostrar. */
    async function run<T>(op: () => Promise<T>): Promise<T | undefined> {
      try {
        return await op();
      } catch (e) {
        set({ error: message(e) });
        return undefined;
      }
    }

    const replaceTask = (task: Task) =>
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === task.id ? task : t)) }));

    /** Rotinas criam/alteram/removem tarefas: recarrega a lista. */
    const refreshTasks = async () => set({ tasks: await backend.listTasks() });

    /** Grava o estado do Pomodoro e reagenda os avisos. */
    async function savePomodoro(state: pomodoro.PomodoroState, history?: pomodoro.History) {
      set(history ? { pomodoro: state, pomodoroHistory: history } : { pomodoro: state });
      await backend.setSetting("pomodoro", state);
      if (history) await backend.setSetting("pomodoroHistory", history);
    }

    const pomodoroConfig = () => pomodoro.configFrom(get().settings);

    async function changePomodoro(next: pomodoro.PomodoroState) {
      await savePomodoro(next);
      await setPomodoroAlarms(pomodoro.alarms(next, pomodoroConfig()));
    }

    const replaceHabit = (habit: HealthHabit) =>
      set((s) => ({ habits: s.habits.map((h) => (h.id === habit.id ? habit : h)) }));

    const replaceRoutine = (routine: Routine) =>
      set((s) => ({ routines: s.routines.map((r) => (r.id === routine.id ? routine : r)) }));

    const mapChecklist = (taskId: number, fn: (items: Task["checklist"]) => Task["checklist"]) =>
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, checklist: fn(t.checklist) } : t)),
      }));

    return {
      projects: [],
      tags: [],
      tasks: [],
      routines: [],
      habits: [],
      doses: [],
      settings: defaultSettings,
      pomodoro: pomodoro.initialState,
      pomodoroHistory: {},
      notes: "",
      loaded: false,
      error: null,
      view: { kind: "today" },
      filters: emptyFilters,
      pendingImportText: null,
      selectedTaskId: null,

      load: () =>
        run(async () => {
          const [projects, tags, tasks, routines, habits, doses, rawSettings] = await Promise.all([
            backend.listProjects(),
            backend.listTags(),
            backend.listTasks(),
            backend.listRoutines(),
            backend.listHealthHabits(),
            backend.listHealthDoses(addDays(todayISO(), -30)),
            backend.getSettings(),
          ]);
          const settings = parseSettings(rawSettings);
          localStorage.setItem(THEME_CACHE_KEY, settings.theme);
          set({
            projects,
            tags,
            tasks,
            routines,
            habits,
            doses,
            settings,
            pomodoro: pomodoro.parseState(rawSettings.pomodoro),
            pomodoroHistory: pomodoro.parseHistory(rawSettings.pomodoroHistory),
            notes: typeof rawSettings.quickNotes === "string" ? rawSettings.quickNotes : "",
            loaded: true,
          });
        }),

      setView: (view) => set({ view, selectedTaskId: null }),
      setFilters: (filters) => set((s) => ({ filters: { ...s.filters, ...filters } })),
      selectTask: (selectedTaskId) => set({ selectedTaskId }),
      clearError: () => set({ error: null }),

      createTask: (input) =>
        run(async () => {
          const task = await backend.createTask(input);
          set((s) => ({ tasks: [...s.tasks, task] }));
          return task;
        }),

      updateTask: (id, changes) =>
        run(async () => {
          const current = get().tasks.find((t) => t.id === id);
          if (!current) return;
          replaceTask(await backend.updateTask(id, { ...toTaskInput(current), ...changes }));
        }),

      toggleTask: (id) =>
        run(async () => {
          const current = get().tasks.find((t) => t.id === id);
          if (!current) return;
          replaceTask(await backend.setTaskCompleted(id, current.completedAt === null));
        }),

      deleteTask: (id) =>
        run(async () => {
          await backend.deleteTask(id);
          set((s) => ({
            tasks: s.tasks.filter((t) => t.id !== id),
            selectedTaskId: s.selectedTaskId === id ? null : s.selectedTaskId,
          }));
        }),

      addChecklistItem: (taskId, title) =>
        run(async () => {
          const item = await backend.addChecklistItem(taskId, title);
          mapChecklist(taskId, (items) => [...items, item]);
        }),

      updateChecklistItem: (taskId, itemId, patch) =>
        run(async () => {
          const item = await backend.updateChecklistItem(itemId, patch);
          mapChecklist(taskId, (items) => items.map((i) => (i.id === itemId ? item : i)));
        }),

      deleteChecklistItem: (taskId, itemId) =>
        run(async () => {
          await backend.deleteChecklistItem(itemId);
          mapChecklist(taskId, (items) => items.filter((i) => i.id !== itemId));
        }),

      createProject: (input) =>
        run(async () => {
          const project = await backend.createProject(input);
          set((s) => ({ projects: [...s.projects, project] }));
          return project;
        }),

      updateProject: (id, input) =>
        run(async () => {
          const project = await backend.updateProject(id, input);
          set((s) => ({ projects: s.projects.map((p) => (p.id === id ? project : p)) }));
        }),

      deleteProject: (id) =>
        run(async () => {
          await backend.deleteProject(id);
          set((s) => ({
            projects: s.projects.filter((p) => p.id !== id),
            tasks: s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
            view: s.view.kind === "project" && s.view.projectId === id ? { kind: "today" } : s.view,
          }));
        }),

      createTag: (input) =>
        run(async () => {
          const tag = await backend.createTag(input);
          set((s) => ({ tags: [...s.tags, tag] }));
          return tag;
        }),

      deleteTag: (id) =>
        run(async () => {
          await backend.deleteTag(id);
          set((s) => ({
            tags: s.tags.filter((t) => t.id !== id),
            tasks: s.tasks.map((t) => ({ ...t, tagIds: t.tagIds.filter((tag) => tag !== id) })),
            filters: s.filters.tagId === id ? { ...s.filters, tagId: null } : s.filters,
            routines: s.routines.map((r) => ({
              ...r,
              tagIds: r.tagIds.filter((tag) => tag !== id),
            })),
          }));
        }),

      materializeRoutines: (today) =>
        run(async () => {
          if ((await backend.materializeRoutines(today)) > 0) await refreshTasks();
        }),

      createRoutine: (input) =>
        run(async () => {
          const routine = await backend.createRoutine(input, todayISO());
          set((s) => ({ routines: [...s.routines, routine] }));
          await refreshTasks();
          return routine;
        }),

      updateRoutine: (id, input) =>
        run(async () => {
          replaceRoutine(await backend.updateRoutine(id, input, todayISO()));
          await refreshTasks();
        }),

      toggleRoutine: (id) =>
        run(async () => {
          const current = get().routines.find((r) => r.id === id);
          if (!current) return;
          replaceRoutine(await backend.setRoutineActive(id, !current.active, todayISO()));
          await refreshTasks();
        }),

      createHabit: (input) =>
        run(async () => {
          const habit = await backend.createHealthHabit(input);
          set((s) => ({ habits: [...s.habits, habit] }));
          return habit;
        }),

      updateHabit: (id, input) =>
        run(async () => replaceHabit(await backend.updateHealthHabit(id, input))),

      toggleHabit: (id) =>
        run(async () => {
          const current = get().habits.find((h) => h.id === id);
          if (current) replaceHabit(await backend.setHealthHabitActive(id, !current.active));
        }),

      deleteHabit: (id) =>
        run(async () => {
          await backend.deleteHealthHabit(id);
          set((s) => ({
            habits: s.habits.filter((h) => h.id !== id),
            doses: s.doses.filter((d) => d.habitId !== id),
          }));
        }),

      toggleDose: (habitId, date, time) =>
        run(async () => {
          const taken = get().doses.some(
            (d) => d.habitId === habitId && d.date === date && d.time === time,
          );
          if (taken) {
            await backend.untakeHealthDose(habitId, date, time);
            set((s) => ({
              doses: s.doses.filter(
                (d) => !(d.habitId === habitId && d.date === date && d.time === time),
              ),
            }));
          } else {
            const dose = await backend.takeHealthDose(habitId, date, time);
            set((s) => ({ doses: [...s.doses, dose] }));
          }
        }),

      updateSettings: (changes) =>
        run(async () => {
          // Aplica na hora (tema muda sem esperar o banco) e depois grava
          set((s) => ({ settings: { ...s.settings, ...changes } }));
          if (changes.theme) localStorage.setItem(THEME_CACHE_KEY, changes.theme);
          for (const [key, value] of Object.entries(changes)) await backend.setSetting(key, value);
        }),

      startPomodoro: (taskId) =>
        run(() =>
          changePomodoro(pomodoro.start(get().pomodoro, Date.now(), pomodoroConfig(), taskId)),
        ),

      pausePomodoro: () =>
        run(() => changePomodoro(pomodoro.pause(get().pomodoro, Date.now(), pomodoroConfig()))),

      resetPomodoro: () => run(() => changePomodoro(pomodoro.reset(get().pomodoro))),

      skipPomodoro: () =>
        run(() => changePomodoro(pomodoro.skip(get().pomodoro, Date.now(), pomodoroConfig()))),

      tickPomodoro: (now = Date.now()) =>
        run(async () => {
          const current = get().pomodoro;
          const { state, completedFocus } = pomodoro.advance(current, now, pomodoroConfig());
          if (state === current) return;
          const history =
            completedFocus.length > 0
              ? pomodoro.addToHistory(get().pomodoroHistory, completedFocus, todayISO())
              : undefined;
          // Os avisos desta fase já estavam agendados desde o início do foco
          await savePomodoro(state, history);
        }),

      saveNotes: (text) =>
        run(async () => {
          const notes = text.slice(0, MAX_NOTES_LENGTH);
          set({ notes });
          await backend.setSetting("quickNotes", notes);
        }),

      importData: (payload) =>
        run(async () => {
          const result = await backend.importData(payload, todayISO());
          await get().load();
          return result;
        }),

      importPastedText: (text) =>
        set({ pendingImportText: text, view: { kind: "io" }, selectedTaskId: null }),

      clearPendingImportText: () => set({ pendingImportText: null }),

      deleteRoutine: (id) =>
        run(async () => {
          await backend.deleteRoutine(id);
          set((s) => ({ routines: s.routines.filter((r) => r.id !== id) }));
          await refreshTasks();
        }),
    };
  });

  // Outra janela alterou os dados: recarrega
  backend.subscribe(() => void store.getState().load());
  return store;
}

export const appStore = createAppStore(defaultBackend());

export function useAppStore<T>(selector: (state: AppState) => T): T {
  return useStore(appStore, selector);
}
