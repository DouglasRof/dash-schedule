import type { Priority, Task } from "@/types";
import { localDateOf } from "@/utils/date";

export type View =
  | { kind: "today" }
  | { kind: "upcoming" }
  | { kind: "all" }
  | { kind: "completed" }
  | { kind: "project"; projectId: number }
  | { kind: "routines" }
  | { kind: "stats" }
  | { kind: "io" }
  | { kind: "health" }
  | { kind: "settings" };

/** Visões que mostram uma lista de tarefas (as outras são telas próprias). */
const SCREENS: View["kind"][] = ["routines", "stats", "io", "health", "settings"];
export const isTaskView = (view: View) => !SCREENS.includes(view.kind);

export interface TaskFilters {
  search: string;
  priority: Priority | null;
  tagId: number | null;
}

export const emptyFilters: TaskFilters = { search: "", priority: null, tagId: null };

export const isDone = (task: Task) => task.completedAt !== null;

/**
 * Tarefa de rotina de um dia que já passou e não foi feita. Não aparece nas
 * listas (rotina não acumula atrasadas), mas conta nas estatísticas.
 */
export function isMissedRoutine(task: Task, today: string): boolean {
  return task.routineId !== null && !isDone(task) && task.dueDate !== null && task.dueDate < today;
}

export function isOverdue(task: Task, today: string): boolean {
  return (
    !isDone(task) && task.dueDate !== null && task.dueDate < today && !isMissedRoutine(task, today)
  );
}

/** A tarefa aparece nesta visão? */
export function inView(task: Task, view: View, today: string): boolean {
  if (isMissedRoutine(task, today)) return false;
  switch (view.kind) {
    case "today":
      // Abertas que vencem hoje ou estão atrasadas + concluídas hoje
      return isDone(task)
        ? localDateOf(task.completedAt!) === today
        : task.dueDate !== null && task.dueDate <= today;
    case "upcoming":
      return !isDone(task) && task.dueDate !== null && task.dueDate > today;
    case "all":
      return !isDone(task);
    case "completed":
      return isDone(task);
    case "project":
      return task.projectId === view.projectId;
    case "routines":
    case "stats":
    case "io":
    case "health":
    case "settings":
      return false;
  }
}

/** Remove acentos e caixa, para a busca achar "relatorio" em "Relatório". */
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function matchesFilters(task: Task, filters: TaskFilters): boolean {
  if (filters.priority !== null && task.priority !== filters.priority) return false;
  if (filters.tagId !== null && !task.tagIds.includes(filters.tagId)) return false;
  const query = normalize(filters.search.trim());
  if (!query) return true;
  return (
    normalize(task.title).includes(query) ||
    normalize(task.description).includes(query) ||
    task.checklist.some((item) => normalize(item.title).includes(query))
  );
}

/**
 * Ordem: abertas antes das concluídas. Abertas por vencimento (sem data por
 * último), depois prioridade e criação. Concluídas da mais recente para a mais antiga.
 */
export function compareTasks(a: Task, b: Task): number {
  if (isDone(a) !== isDone(b)) return isDone(a) ? 1 : -1;
  if (isDone(a)) return b.completedAt!.localeCompare(a.completedAt!) || b.id - a.id;
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  }
  return b.priority - a.priority || a.id - b.id;
}

export function selectTasks(
  tasks: Task[],
  view: View,
  filters: TaskFilters,
  today: string,
): Task[] {
  return tasks
    .filter((t) => inView(t, view, today) && matchesFilters(t, filters))
    .sort(compareTasks);
}

/** Quantidade de tarefas abertas em cada visão (para os contadores da barra lateral). */
export function countOpen(tasks: Task[], view: View, today: string): number {
  return tasks.filter((t) => !isDone(t) && inView(t, view, today)).length;
}

export function checklistProgress(task: Task): { done: number; total: number } {
  return {
    done: task.checklist.filter((i) => i.done).length,
    total: task.checklist.length,
  };
}

/** Progresso do dia: concluídas hoje / (abertas para hoje ou atrasadas + concluídas hoje). */
export function todayProgress(tasks: Task[], today: string): { done: number; total: number } {
  const todays = tasks.filter((t) => inView(t, { kind: "today" }, today));
  return { done: todays.filter(isDone).length, total: todays.length };
}
