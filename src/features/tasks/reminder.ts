import type { Task } from "@/types";
import { isDone } from "./selectors";

/** A partir de que hora o lembrete do dia pode ser enviado. */
export const REMINDER_HOUR = 8;

/**
 * Texto do lembrete diário, ou `null` se não houver nada pendente para hoje.
 */
export function dailyReminder(
  tasks: Task[],
  today: string,
): { title: string; body: string } | null {
  const open = tasks.filter((t) => !isDone(t) && t.dueDate !== null && t.dueDate <= today);
  if (open.length === 0) return null;
  const overdue = open.filter((t) => t.dueDate! < today).length;

  const count = open.length === 1 ? "1 tarefa" : `${open.length} tarefas`;
  const late = overdue === 0 ? "" : overdue === 1 ? " (1 atrasada)" : ` (${overdue} atrasadas)`;
  const preview = open
    .slice(0, 3)
    .map((t) => `• ${t.title}`)
    .join("\n");
  return { title: `Você tem ${count} para hoje${late}`, body: preview };
}
