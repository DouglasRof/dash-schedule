import { isTauri } from "@tauri-apps/api/core";
import type {
  AppInfo,
  ChecklistItem,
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
import type { ImportPayload, ImportResult } from "@/features/io/types";
import { createMemoryBackend } from "./memoryBackend";
import { tauriBackend } from "./tauriBackend";

/** Operações de dados do app. No desktop, cada método vira um comando Rust. */
export interface Backend {
  appInfo(): Promise<AppInfo>;

  listProjects(): Promise<Project[]>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: number, input: ProjectInput): Promise<Project>;
  deleteProject(id: number): Promise<void>;

  listTags(): Promise<Tag[]>;
  createTag(input: TagInput): Promise<Tag>;
  deleteTag(id: number): Promise<void>;

  listTasks(): Promise<Task[]>;
  createTask(input: TaskInput): Promise<Task>;
  updateTask(id: number, input: TaskInput): Promise<Task>;
  setTaskCompleted(id: number, completed: boolean): Promise<Task>;
  deleteTask(id: number): Promise<void>;

  /** `today` é a data local do usuário (`YYYY-MM-DD`). */
  listRoutines(): Promise<Routine[]>;
  createRoutine(input: RoutineInput, today: string): Promise<Routine>;
  updateRoutine(id: number, input: RoutineInput, today: string): Promise<Routine>;
  setRoutineActive(id: number, active: boolean, today: string): Promise<Routine>;
  deleteRoutine(id: number): Promise<void>;
  /** Cria as tarefas de hoje das rotinas; retorna quantas foram criadas. */
  materializeRoutines(today: string): Promise<number>;

  listHealthHabits(): Promise<HealthHabit[]>;
  createHealthHabit(input: HealthHabitInput): Promise<HealthHabit>;
  updateHealthHabit(id: number, input: HealthHabitInput): Promise<HealthHabit>;
  setHealthHabitActive(id: number, active: boolean): Promise<HealthHabit>;
  deleteHealthHabit(id: number): Promise<void>;
  /** Horários feitos a partir de `from` (`YYYY-MM-DD`). */
  listHealthDoses(from: string): Promise<HealthDose[]>;
  takeHealthDose(habitId: number, date: string, time: string): Promise<HealthDose>;
  untakeHealthDose(habitId: number, date: string, time: string): Promise<void>;

  getSettings(): Promise<Record<string, unknown>>;
  setSetting(key: string, value: unknown): Promise<void>;

  /** Importa tudo numa transação; projetos e tags por nome (cria os que faltam). */
  importData(payload: ImportPayload, today: string): Promise<ImportResult>;

  addChecklistItem(taskId: number, title: string): Promise<ChecklistItem>;
  updateChecklistItem(id: number, patch: ChecklistItemPatch): Promise<ChecklistItem>;
  deleteChecklistItem(id: number): Promise<void>;

  /**
   * Avisa quando os dados foram alterados por outra janela do app (ex.: tarefa
   * concluída na janela flutuante). Retorna a função para cancelar.
   */
  subscribe(onChange: () => void): () => void;
}

/**
 * Dentro do app desktop usa o SQLite (Rust). No navegador (`npm run dev`) e nos
 * testes usa um backend em memória, para dar para desenvolver a UI sem o Tauri.
 */
export function defaultBackend(): Backend {
  if (isTauri()) return tauriBackend;
  // Dados de exemplo só no `npm run dev` (nem nos testes, nem nos testes de ponta a ponta)
  const seed = import.meta.env.MODE === "development";
  return createMemoryBackend({ seed });
}
