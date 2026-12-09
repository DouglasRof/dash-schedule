import type {
  HealthDose,
  HealthHabit,
  HealthHabitInput,
  Priority,
  Project,
  Routine,
  RoutineInput,
  Tag,
  Task,
  TaskInput,
} from "@/types";
import { fallsOn } from "@/features/routines/weekdays";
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
  let routines: Routine[] = [];
  let habits: HealthHabit[] = [];
  let doses: HealthDose[] = [];
  const settings: Record<string, unknown> = {};
  /** "rotina:data" dos dias em que a tarefa da rotina foi excluída */
  const skips = new Set<string>();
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

  const validateRoutine = (input: RoutineInput) => {
    if (!input.weekdays || input.weekdays > 127) {
      throw new Error("escolha pelo menos um dia da semana");
    }
    return {
      title: required(input.title, "título da rotina"),
      description: (input.description ?? "").trim(),
      priority: (input.priority ?? 0) as Priority,
      projectId: input.projectId ?? null,
      weekdays: input.weekdays,
      tagIds: [...new Set(input.tagIds ?? [])].sort((a, b) => a - b),
    };
  };

  const pendingOf = (routineId: number, from?: string) =>
    tasks.filter(
      (t) =>
        t.routineId === routineId &&
        t.completedAt === null &&
        (from === undefined || (t.dueDate !== null && t.dueDate >= from)),
    );

  const removeTasks = (doomed: Task[]) => {
    const ids = new Set(doomed.map((t) => t.id));
    tasks = tasks.filter((t) => !ids.has(t.id));
  };

  const materialize = (today: string) => {
    let created = 0;
    for (const r of routines) {
      if (!r.active || !fallsOn(r.weekdays, today) || skips.has(`${r.id}:${today}`)) continue;
      if (tasks.some((t) => t.routineId === r.id && t.dueDate === today)) continue;
      tasks.push({
        id: nextId++,
        projectId: r.projectId,
        title: r.title,
        description: r.description,
        priority: r.priority,
        dueDate: today,
        completedAt: null,
        createdAt: now(),
        updatedAt: now(),
        checklist: [],
        tagIds: [...r.tagIds],
        routineId: r.id,
      });
      created++;
    }
    return created;
  };

  const findRoutine = (id: number) => {
    const routine = routines.find((r) => r.id === id);
    if (!routine) throw new Error("registro não encontrado");
    return routine;
  };

  const validateHabit = (input: HealthHabitInput) => {
    const times = [...new Set(input.times.map((t) => t.trim()))].sort();
    if (times.length === 0) throw new Error("adicione pelo menos um horário");
    const bad = times.find((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t));
    if (bad) throw new Error(`horário inválido: "${bad}" (use HH:MM)`);
    if (!input.weekdays || input.weekdays > 127)
      throw new Error("escolha pelo menos um dia da semana");
    return {
      name: required(input.name, "nome"),
      kind: input.kind,
      dose: (input.dose ?? "").trim(),
      times,
      weekdays: input.weekdays,
    };
  };

  const findHabit = (id: number) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit) throw new Error("registro não encontrado");
    return habit;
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
      for (const r of routines) if (r.projectId === id) r.projectId = null;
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
      for (const r of routines) r.tagIds = r.tagIds.filter((t) => t !== id);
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
        routineId: null,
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
      const task = findTask(id);
      if (task.routineId !== null && task.dueDate) skips.add(`${task.routineId}:${task.dueDate}`);
      tasks = tasks.filter((t) => t.id !== id);
    },

    listRoutines: async () =>
      clone(
        [...routines].sort(
          (a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title),
        ),
      ),
    createRoutine: async (input, today) => {
      const routine: Routine = {
        id: nextId++,
        ...validateRoutine(input),
        active: true,
        createdAt: now(),
      };
      routines.push(routine);
      materialize(today);
      return clone(routine);
    },
    updateRoutine: async (id, input, today) => {
      const routine = findRoutine(id);
      Object.assign(routine, validateRoutine(input));
      for (const task of pendingOf(id, today)) {
        if (!fallsOn(routine.weekdays, task.dueDate!)) {
          removeTasks([task]);
          continue;
        }
        Object.assign(task, {
          title: routine.title,
          description: routine.description,
          priority: routine.priority,
          projectId: routine.projectId,
          tagIds: [...routine.tagIds],
          updatedAt: now(),
        });
      }
      materialize(today);
      return clone(routine);
    },
    setRoutineActive: async (id, active, today) => {
      const routine = findRoutine(id);
      routine.active = active;
      if (active) materialize(today);
      else removeTasks(pendingOf(id, today));
      return clone(routine);
    },
    deleteRoutine: async (id) => {
      findRoutine(id);
      removeTasks(pendingOf(id));
      for (const task of tasks) if (task.routineId === id) task.routineId = null;
      routines = routines.filter((r) => r.id !== id);
    },
    materializeRoutines: async (today) => materialize(today),

    listHealthHabits: async () =>
      clone(
        [...habits].sort(
          (a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name),
        ),
      ),
    createHealthHabit: async (input) => {
      const habit: HealthHabit = {
        id: nextId++,
        ...validateHabit(input),
        active: true,
        createdAt: now(),
      };
      habits.push(habit);
      return clone(habit);
    },
    updateHealthHabit: async (id, input) => {
      const habit = findHabit(id);
      Object.assign(habit, validateHabit(input));
      return clone(habit);
    },
    setHealthHabitActive: async (id, active) => {
      const habit = findHabit(id);
      habit.active = active;
      return clone(habit);
    },
    deleteHealthHabit: async (id) => {
      findHabit(id);
      habits = habits.filter((h) => h.id !== id);
      doses = doses.filter((d) => d.habitId !== id);
    },
    listHealthDoses: async (from) => clone(doses.filter((d) => d.date >= from)),
    takeHealthDose: async (habitId, date, time) => {
      findHabit(habitId);
      let dose = doses.find((d) => d.habitId === habitId && d.date === date && d.time === time);
      if (!dose) {
        dose = { id: nextId++, habitId, date, time, takenAt: now() };
        doses.push(dose);
      }
      return clone(dose);
    },
    untakeHealthDose: async (habitId, date, time) => {
      doses = doses.filter((d) => !(d.habitId === habitId && d.date === date && d.time === time));
    },

    getSettings: async () => clone(settings),
    setSetting: async (key, value) => {
      settings[key] = value;
    },

    async importData(payload, today) {
      const result = { tasks: 0, routines: 0, projects: 0, tags: 0 };
      const projectId = async (name: string | null, color?: string | null) => {
        if (!name?.trim()) return null;
        const found = projects.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
        if (found) return found.id;
        result.projects++;
        return (await backend.createProject({ name, color: color ?? undefined })).id;
      };
      const tagIds = async (names: { name: string; color?: string | null }[]) => {
        const ids: number[] = [];
        for (const { name, color } of names) {
          const clean = name.replace(/^#/, "").trim();
          if (!clean) continue;
          const found = tags.find((t) => t.name.toLowerCase() === clean.toLowerCase());
          if (found) ids.push(found.id);
          else {
            result.tags++;
            ids.push((await backend.createTag({ name: clean, color: color ?? undefined })).id);
          }
        }
        return ids;
      };
      // Tudo ou nada, como no Rust: valida antes de gravar
      for (const [i, t] of payload.tasks.entries()) {
        if (!t.title.trim()) throw new Error(`item ${i + 1}: título da tarefa é obrigatório`);
      }
      for (const p of payload.projects) await projectId(p.name, p.color);
      await tagIds(payload.tags);
      for (const t of payload.tasks) {
        const task = await backend.createTask({
          title: t.title,
          description: t.description,
          priority: t.priority,
          dueDate: t.dueDate,
          projectId: await projectId(t.project),
          tagIds: await tagIds(t.tags.map((name) => ({ name }))),
        });
        for (const item of t.checklist) {
          const created = await backend.addChecklistItem(task.id, item.title);
          if (item.done) await backend.updateChecklistItem(created.id, { done: true });
        }
        if (t.completed) {
          findTask(task.id).completedAt = t.completedAt ?? now();
        }
        result.tasks++;
      }
      for (const r of payload.routines) {
        const routine = await backend.createRoutine(
          {
            title: r.title,
            description: r.description,
            priority: r.priority,
            projectId: await projectId(r.project),
            weekdays: r.weekdays,
            tagIds: await tagIds(r.tags.map((name) => ({ name }))),
          },
          today,
        );
        if (!r.active) await backend.setRoutineActive(routine.id, false, today);
        result.routines++;
      }
      return result;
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
  // Só para os dados de exemplo: conclusões em dias passados
  const backdate = (id: number, completedAt: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) task.completedAt = completedAt;
  };
  const ready = seedExamples(backend, backdate);
  return {
    ...backend,
    listProjects: () => ready.then(backend.listProjects),
    listTags: () => ready.then(backend.listTags),
    listTasks: () => ready.then(backend.listTasks),
    listRoutines: () => ready.then(backend.listRoutines),
    listHealthHabits: () => ready.then(backend.listHealthHabits),
    listHealthDoses: (from) => ready.then(() => backend.listHealthDoses(from)),
  };
}

/** Dados de exemplo para desenvolver a UI no navegador. */
async function seedExamples(b: Backend, backdate: (id: number, completedAt: string) => void) {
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

  await b.createRoutine(
    { title: "Beber 2 garrafas de água", weekdays: 127, tagIds: [quick.id] },
    today,
  );
  await b.createRoutine({ title: "Ler e-mails", weekdays: 0b0011111, projectId: work.id }, today);
  await b.createRoutine({ title: "Faxina", weekdays: 0b1000000, projectId: home.id }, today);

  const water = await b.createHealthHabit({
    name: "Beber água",
    kind: "water",
    dose: "500 ml",
    times: ["09:00", "11:00", "14:00", "16:00", "18:00"],
    weekdays: 127,
  });
  await b.createHealthHabit({
    name: "Vitamina D",
    kind: "medicine",
    dose: "1 cápsula",
    times: ["08:00"],
    weekdays: 127,
  });
  await b.takeHealthDose(water.id, today, "09:00");

  // Conclusões nos últimos 13 dias, para as estatísticas terem o que mostrar
  const perDay = [3, 5, 2, 0, 4, 6, 3, 1, 4, 2, 5, 3, 0];
  for (const [i, count] of perDay.entries()) {
    const date = addDays(today, -(perDay.length - i));
    for (let n = 0; n < count; n++) {
      const t = await b.createTask({ title: `Tarefa concluída ${n + 1}`, dueDate: date });
      await b.setTaskCompleted(t.id, true);
      backdate(t.id, new Date(`${date}T12:00:00`).toISOString());
    }
  }
}
