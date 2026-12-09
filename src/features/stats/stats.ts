// Estatísticas calculadas a partir das tarefas (tudo local, sem backend).
import type { Priority, Project, Routine, Task } from "@/types";
import { addDays, localDateOf } from "@/utils/date";
import { isDone, isMissedRoutine, isOverdue } from "@/features/tasks/selectors";

export interface DayCount {
  date: string;
  count: number;
}

/** Quantas tarefas foram concluídas em cada dia (data local). */
function completionsByDay(tasks: Task[]): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const t of tasks) {
    if (!t.completedAt) continue;
    const day = localDateOf(t.completedAt);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return byDay;
}

/** Concluídas por dia nos últimos `days` dias, terminando hoje. */
export function dailySeries(tasks: Task[], today: string, days = 14): DayCount[] {
  const byDay = completionsByDay(tasks);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    return { date, count: byDay.get(date) ?? 0 };
  });
}

/** Concluídas nos últimos 7 dias (incluindo hoje). */
export function completedLastDays(tasks: Task[], today: string, days = 7): number {
  return dailySeries(tasks, today, days).reduce((sum, d) => sum + d.count, 0);
}

/**
 * Sequência de dias seguidos com pelo menos uma tarefa concluída. A atual
 * continua viva se hoje ainda não teve conclusão mas ontem teve.
 */
export function streak(tasks: Task[], today: string): { current: number; best: number } {
  const byDay = completionsByDay(tasks);
  let current = 0;
  let day = byDay.has(today) ? today : addDays(today, -1);
  while (byDay.has(day)) {
    current++;
    day = addDays(day, -1);
  }

  let best = 0;
  for (const start of byDay.keys()) {
    if (byDay.has(addDays(start, -1))) continue; // não é início de sequência
    let length = 0;
    let d = start;
    while (byDay.has(d)) {
      length++;
      d = addDays(d, 1);
    }
    best = Math.max(best, length);
  }
  return { current, best };
}

export function overdueCount(tasks: Task[], today: string): number {
  return tasks.filter((t) => isOverdue(t, today)).length;
}

export interface ProjectProgress {
  project: Project;
  done: number;
  total: number;
}

/** Progresso de cada projeto (ignora rotinas perdidas). */
export function projectProgress(
  tasks: Task[],
  projects: Project[],
  today: string,
): ProjectProgress[] {
  return projects
    .filter((p) => !p.archived)
    .map((project) => {
      const own = tasks.filter((t) => t.projectId === project.id && !isMissedRoutine(t, today));
      return { project, done: own.filter(isDone).length, total: own.length };
    })
    .filter((p) => p.total > 0);
}

/** Tarefas abertas por prioridade (alta → nenhuma). */
export function openByPriority(
  tasks: Task[],
  today: string,
): { priority: Priority; count: number }[] {
  const open = tasks.filter((t) => !isDone(t) && !isMissedRoutine(t, today));
  return ([3, 2, 1, 0] as Priority[]).map((priority) => ({
    priority,
    count: open.filter((t) => t.priority === priority).length,
  }));
}

export interface RoutineAdherence {
  routine: Routine;
  done: number;
  total: number;
}

/**
 * Quantos dias de cada rotina foram cumpridos nos últimos `days` dias.
 * Hoje só conta se já foi feita (o dia ainda não acabou).
 */
export function routineAdherence(
  tasks: Task[],
  routines: Routine[],
  today: string,
  days = 7,
): RoutineAdherence[] {
  const from = addDays(today, -(days - 1));
  return routines
    .map((routine) => {
      const instances = tasks.filter(
        (t) =>
          t.routineId === routine.id &&
          t.dueDate !== null &&
          t.dueDate >= from &&
          (t.dueDate < today || isDone(t)),
      );
      return { routine, done: instances.filter(isDone).length, total: instances.length };
    })
    .filter((r) => r.total > 0);
}
