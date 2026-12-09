// Backup em JSON (exportar e importar de volta) e planilha CSV.
import type { Project, Routine, Tag, Task } from "@/types";
import { priorityLabel } from "@/features/tasks/priority";
import { toCsv } from "./csv";
import { emptyPayload, type ImportPayload, type ImportRoutine, type ImportTask } from "./types";

export const BACKUP_FORMAT = "tascker-backup";
/** Backups exportados quando o app ainda se chamava "Task App" */
const LEGACY_BACKUP_FORMAT = "task-app-backup";
export const BACKUP_VERSION = 1;

export interface AppData {
  projects: Project[];
  tags: Tag[];
  tasks: Task[];
  routines: Routine[];
}

/**
 * Tarefas pendentes geradas por rotinas ficam de fora: ao importar, a própria
 * rotina recria a de hoje (senão ficaria duplicada). As concluídas entram (histórico).
 */
const exportable = (tasks: Task[]) => tasks.filter((t) => t.routineId === null || t.completedAt);

function names(data: AppData) {
  const project = (id: number | null) => data.projects.find((p) => p.id === id)?.name ?? null;
  const tags = (ids: number[]) =>
    ids.map((id) => data.tags.find((t) => t.id === id)?.name).filter((n): n is string => !!n);
  return { project, tags };
}

export function toBackup(data: AppData, now = new Date()) {
  const { project, tags } = names(data);
  const tasks: ImportTask[] = exportable(data.tasks).map((t) => ({
    title: t.title,
    description: t.description,
    priority: t.priority,
    dueDate: t.dueDate,
    project: project(t.projectId),
    tags: tags(t.tagIds),
    completed: t.completedAt !== null,
    completedAt: t.completedAt,
    checklist: t.checklist.map((i) => ({ title: i.title, done: i.done })),
  }));
  const routines: ImportRoutine[] = data.routines.map((r) => ({
    title: r.title,
    description: r.description,
    priority: r.priority,
    project: project(r.projectId),
    weekdays: r.weekdays,
    tags: tags(r.tagIds),
    active: r.active,
  }));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    projects: data.projects.map((p) => ({ name: p.name, color: p.color })),
    tags: data.tags.map((t) => ({ name: t.name, color: t.color })),
    tasks,
    routines,
  };
}

/** Lê um backup nosso, ou uma lista simples de tarefas em JSON (`[{ "title": … }]`). */
export function parseJsonImport(text: string): ImportPayload {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("O arquivo não é um JSON válido.");
  }
  const payload = emptyPayload();
  const asArray = (v: unknown) => (Array.isArray(v) ? v : []);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const pr = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 3 ? (v as 0 | 1 | 2 | 3) : 0);

  const record = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const rawTasks = Array.isArray(data) ? data : asArray(record.tasks);
  if (
    !Array.isArray(data) &&
    ![BACKUP_FORMAT, LEGACY_BACKUP_FORMAT].includes(String(record.format)) &&
    !Array.isArray(record.tasks)
  ) {
    throw new Error("JSON não reconhecido: esperado um backup do Tascker ou uma lista de tarefas.");
  }

  payload.projects = asArray(record.projects)
    .map((p) => ({ name: str(p?.name), color: str(p?.color) || null }))
    .filter((p) => p.name);
  payload.tags = asArray(record.tags)
    .map((t) => ({ name: str(t?.name), color: str(t?.color) || null }))
    .filter((t) => t.name);
  payload.tasks = rawTasks
    .map((t) => ({
      title: str(t?.title ?? t?.name ?? t?.content).trim(),
      description: str(t?.description),
      priority: pr(t?.priority),
      dueDate: str(t?.dueDate) || null,
      project: str(t?.project) || null,
      tags: asArray(t?.tags).map(str).filter(Boolean),
      completed: Boolean(t?.completed),
      completedAt: str(t?.completedAt) || null,
      checklist: asArray(t?.checklist)
        .map((i) => ({ title: str(i?.title), done: Boolean(i?.done) }))
        .filter((i) => i.title),
    }))
    .filter((t) => t.title);
  payload.routines = asArray(record.routines)
    .map((r) => ({
      title: str(r?.title).trim(),
      description: str(r?.description),
      priority: pr(r?.priority),
      project: str(r?.project) || null,
      weekdays: typeof r?.weekdays === "number" ? r.weekdays : 0,
      tags: asArray(r?.tags).map(str).filter(Boolean),
      active: r?.active !== false,
    }))
    .filter((r) => r.title && r.weekdays > 0 && r.weekdays <= 127);
  return payload;
}

export const CSV_HEADERS = [
  "Título",
  "Descrição",
  "Prioridade",
  "Vencimento",
  "Projeto",
  "Tags",
  "Concluída",
  "Concluída em",
  "Checklist",
];

/** Planilha de tarefas (separador `;` e BOM, para o Excel em português abrir certo). */
export function toTasksCsv(data: AppData): string {
  const { project, tags } = names(data);
  const rows = exportable(data.tasks).map((t) => [
    t.title,
    t.description,
    t.priority > 0 ? priorityLabel(t.priority) : "",
    t.dueDate ?? "",
    project(t.projectId) ?? "",
    tags(t.tagIds).join("; "),
    t.completedAt ? "Sim" : "Não",
    t.completedAt ? new Date(t.completedAt).toLocaleString("pt-BR") : "",
    t.checklist.map((i) => `[${i.done ? "x" : " "}] ${i.title}`).join(" | "),
  ]);
  return "\uFEFF" + toCsv([CSV_HEADERS, ...rows], ";");
}
