// Espelham ImportPayload e afins de src-tauri/src/models.rs.
import type { Priority } from "@/types";

export interface ImportChecklistItem {
  title: string;
  done: boolean;
}

/** Uma tarefa a importar. Projeto e tags por nome: os que não existem são criados. */
export interface ImportTask {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  project: string | null;
  tags: string[];
  completed: boolean;
  completedAt: string | null;
  checklist: ImportChecklistItem[];
}

export interface ImportRoutine {
  title: string;
  description: string;
  priority: Priority;
  project: string | null;
  weekdays: number;
  tags: string[];
  active: boolean;
}

export interface ImportNamed {
  name: string;
  color: string | null;
}

export interface ImportPayload {
  projects: ImportNamed[];
  tags: ImportNamed[];
  tasks: ImportTask[];
  routines: ImportRoutine[];
}

export interface ImportResult {
  tasks: number;
  routines: number;
  projects: number;
  tags: number;
}

export const emptyPayload = (): ImportPayload => ({
  projects: [],
  tags: [],
  tasks: [],
  routines: [],
});

export const draft = (title: string, overrides: Partial<ImportTask> = {}): ImportTask => ({
  title,
  description: "",
  priority: 0,
  dueDate: null,
  project: null,
  tags: [],
  completed: false,
  completedAt: null,
  checklist: [],
  ...overrides,
});
