// Espelham os modelos de src-tauri/src/models.rs (serializados em camelCase).

/** 0 = nenhuma, 1 = baixa, 2 = média, 3 = alta */
export type Priority = 0 | 1 | 2 | 3;

export interface AppInfo {
  name: string;
  version: string;
}

export interface Project {
  id: number;
  name: string;
  color: string;
  archived: boolean;
  createdAt: string;
}

export interface ProjectInput {
  name: string;
  color?: string;
  archived?: boolean;
}

export interface ChecklistItem {
  id: number;
  taskId: number;
  title: string;
  done: boolean;
  position: number;
}

export interface ChecklistItemPatch {
  title?: string;
  done?: boolean;
}

export interface Task {
  id: number;
  projectId: number | null;
  title: string;
  description: string;
  priority: Priority;
  /** `YYYY-MM-DD` */
  dueDate: string | null;
  /** ISO 8601 (UTC) */
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  checklist: ChecklistItem[];
  tagIds: number[];
}

export interface TaskInput {
  title: string;
  description?: string;
  priority?: Priority;
  dueDate?: string | null;
  projectId?: number | null;
  tagIds?: number[];
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface TagInput {
  name: string;
  color?: string;
}
