import type { Priority, Project, Tag, Task, TaskInput } from "@/types";
import { addDays, todayISO } from "@/utils/date";
import type { Backend } from "./backend";

/**
 * Backend em memória com as mesmas regras do Rust (validação, exclusões em
 * cascata). Usado no navegador e nos testes. Os dados somem ao recarregar.
 */
export function createMemoryBackend({ seed = false } = {}): Backend {
  let projects: Project[] = [];
  let tags: Tag[] = [];
  let tasks: Task[] = [];
  let nextId = 1;

  const now = () => new Date().toISOString();
  const clone = <T>(value: T): T => structuredClone(value);

  const required = (value: string, field: string) => {
    const trimmed = value.trim();
    if (!trimmed) throw new Error(`${field} é obrigatório`);
    return trimmed;
  };

  const findTask = (id: number) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new Error("registro não encontrado");
    return task;
  };

  const applyInput = (task: Task, input: TaskInput) => {
    const priority = input.priority ?? 0;
    if (priority < 0 || priority > 3) throw new Error("prioridade deve ser de 0 a 3");
    const dueDate = input.dueDate?.trim() || null;
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      throw new Error(`data inválida: "${dueDate}" (use AAAA-MM-DD)`);
    }
    task.title = required(input.title, "título da tarefa");
    task.description = (input.description ?? "").trim();
    task.priority = priority as Priority;
    task.dueDate = dueDate;
    task.projectId = input.projectId ?? null;
    task.tagIds = [...new Set(input.tagIds ?? [])].sort((a, b) => a - b);
    task.updatedAt = now();
  };

  const backend: Backend = {
    appInfo: async () => ({ name: "Task App", version: "dev" }),

    listProjects: async () =>
      clone(
        [...projects].sort(
          (a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name),
        ),
      ),
    createProject: async (input) => {
      const project: Project = {
        id: nextId++,
        name: required(input.name, "nome do projeto"),
        color: input.color ?? "#6366f1",
        archived: input.archived ?? false,
        createdAt: now(),
      };
      projects.push(project);
      return clone(project);
    },
    updateProject: async (id, input) => {
      const project = projects.find((p) => p.id === id);
      if (!project) throw new Error("registro não encontrado");
      project.name = required(input.name, "nome do projeto");
      project.color = input.color ?? "#6366f1";
      project.archived = input.archived ?? false;
      return clone(project);
    },
    deleteProject: async (id) => {
      projects = projects.filter((p) => p.id !== id);
      for (const task of tasks) if (task.projectId === id) task.projectId = null;
    },

    listTags: async () => clone([...tags].sort((a, b) => a.name.localeCompare(b.name))),
    createTag: async (input) => {
      const name = required(input.name, "nome da tag");
      if (tags.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`a tag "${name}" já existe`);
      }
      const tag: Tag = { id: nextId++, name, color: input.color ?? "#64748b" };
      tags.push(tag);
      return clone(tag);
    },
    deleteTag: async (id) => {
      tags = tags.filter((t) => t.id !== id);
      for (const task of tasks) task.tagIds = task.tagIds.filter((t) => t !== id);
    },

    listTasks: async () => clone(tasks),
    createTask: async (input) => {
      const task: Task = {
        id: nextId++,
        projectId: null,
        title: "",
        description: "",
        priority: 0,
        dueDate: null,
        completedAt: null,
        createdAt: now(),
        updatedAt: now(),
        checklist: [],
        tagIds: [],
      };
      applyInput(task, input);
      tasks.push(task);
      return clone(task);
    },
    updateTask: async (id, input) => {
      const task = findTask(id);
      applyInput(task, input);
      return clone(task);
    },
    setTaskCompleted: async (id, completed) => {
      const task = findTask(id);
      task.completedAt = completed ? (task.completedAt ?? now()) : null;
      task.updatedAt = now();
      return clone(task);
    },
    deleteTask: async (id) => {
      findTask(id);
      tasks = tasks.filter((t) => t.id !== id);
    },

    addChecklistItem: async (taskId, title) => {
      const task = findTask(taskId);
      const item = {
        id: nextId++,
        taskId,
        title: required(title, "texto do item"),
        done: false,
        position: task.checklist.length
          ? Math.max(...task.checklist.map((i) => i.position)) + 1
          : 0,
      };
      task.checklist.push(item);
      return clone(item);
    },
    updateChecklistItem: async (id, patch) => {
      const item = tasks.flatMap((t) => t.checklist).find((i) => i.id === id);
      if (!item) throw new Error("registro não encontrado");
      if (patch.title !== undefined) item.title = required(patch.title, "texto do item");
      if (patch.done !== undefined) item.done = patch.done;
      return clone(item);
    },
    deleteChecklistItem: async (id) => {
      for (const task of tasks) task.checklist = task.checklist.filter((i) => i.id !== id);
    },

    // Uma única janela no navegador: nada a sincronizar
    subscribe: () => () => {},
  };

  if (!seed) return backend;
  // As listagens esperam os exemplos terminarem de ser criados.
  const ready = seedExamples(backend);
  return {
    ...backend,
    listProjects: () => ready.then(backend.listProjects),
    listTags: () => ready.then(backend.listTags),
    listTasks: () => ready.then(backend.listTasks),
  };
}

/** Dados de exemplo para desenvolver a UI no navegador. */
async function seedExamples(b: Backend) {
  const today = todayISO();
  const work = await b.createProject({ name: "Trabalho", color: "#6366f1" });
  const home = await b.createProject({ name: "Casa", color: "#10b981" });
  const urgent = await b.createTag({ name: "urgente", color: "#ef4444" });
  const quick = await b.createTag({ name: "rápida", color: "#0ea5e9" });

  const report = await b.createTask({
    title: "Enviar relatório semanal",
    priority: 3,
    dueDate: today,
    projectId: work.id,
    tagIds: [urgent.id],
  });
  await b.addChecklistItem(report.id, "Juntar métricas");
  const item = await b.addChecklistItem(report.id, "Revisar gráficos");
  await b.addChecklistItem(report.id, "Enviar por e-mail");
  await b.updateChecklistItem(item.id, { done: true });

  await b.createTask({
    title: "Pagar conta de luz",
    priority: 2,
    dueDate: addDays(today, -1),
    projectId: home.id,
  });
  const done = await b.createTask({
    title: "Responder e-mails",
    dueDate: today,
    tagIds: [quick.id],
  });
  await b.setTaskCompleted(done.id, true);
  await b.createTask({
    title: "Reunião de planejamento",
    priority: 1,
    dueDate: addDays(today, 2),
    projectId: work.id,
  });
  await b.createTask({ title: "Comprar presente", dueDate: addDays(today, 5), projectId: home.id });
  await b.createTask({ title: "Ler um capítulo do livro", description: "Sem data definida" });
}
