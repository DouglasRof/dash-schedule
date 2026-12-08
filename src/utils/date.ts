// Datas de vencimento são strings `YYYY-MM-DD` no fuso local do usuário.

/** Data local no formato `YYYY-MM-DD`. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Converte `YYYY-MM-DD` em Date ao meio-dia local (evita problemas de fuso/horário de verão). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Diferença em dias entre duas datas `YYYY-MM-DD` (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

/** Data local (`YYYY-MM-DD`) de um timestamp ISO em UTC. */
export function localDateOf(timestamp: string): string {
  return toISODate(new Date(timestamp));
}

export type DueTone = "overdue" | "today" | "soon" | "later";

export interface DueLabel {
  label: string;
  tone: DueTone;
}

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

/** Rótulo amigável para a data de vencimento: "Hoje", "Amanhã", "sexta-feira", "12 de dez."… */
export function formatDue(iso: string, today = todayISO()): DueLabel {
  const diff = daysBetween(today, iso);
  if (diff === 0) return { label: "Hoje", tone: "today" };
  if (diff === 1) return { label: "Amanhã", tone: "soon" };
  if (diff === -1) return { label: "Ontem", tone: "overdue" };
  const date = parseISODate(iso);
  if (diff < 0) return { label: dayMonth.format(date), tone: "overdue" };
  if (diff < 7) return { label: weekday.format(date), tone: "soon" };
  return { label: dayMonth.format(date), tone: "later" };
}
