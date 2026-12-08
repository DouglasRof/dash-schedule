import { createAppStore } from "@/store/appStore";
import { createMemoryBackend } from "@/services/memoryBackend";

function setup() {
  const store = createAppStore(createMemoryBackend());
  return { store, s: () => store.getState() };
}

describe("appStore", () => {
  it("cria, edita parcialmente, conclui e exclui tarefa", async () => {
    const { s } = setup();
    await s().load();
    expect(s().loaded).toBe(true);

    const task = await s().createTask({ title: "Estudar", priority: 2 });
    expect(s().tasks).toHaveLength(1);

    await s().updateTask(task!.id, { dueDate: "2026-12-10" });
    expect(s().tasks[0]).toMatchObject({ title: "Estudar", priority: 2, dueDate: "2026-12-10" });

    await s().toggleTask(task!.id);
    expect(s().tasks[0].completedAt).not.toBeNull();
    await s().toggleTask(task!.id);
    expect(s().tasks[0].completedAt).toBeNull();

    s().selectTask(task!.id);
    await s().deleteTask(task!.id);
    expect(s().tasks).toHaveLength(0);
    expect(s().selectedTaskId).toBeNull();
  });

  it("gerencia o checklist", async () => {
    const { s } = setup();
    const task = await s().createTask({ title: "Mudança" });
    await s().addChecklistItem(task!.id, "Caixas");
    const item = s().tasks[0].checklist[0];

    await s().updateChecklistItem(task!.id, item.id, { done: true });
    expect(s().tasks[0].checklist[0].done).toBe(true);

    await s().deleteChecklistItem(task!.id, item.id);
    expect(s().tasks[0].checklist).toHaveLength(0);
  });

  it("excluir projeto mantém as tarefas e volta para Hoje", async () => {
    const { s } = setup();
    const project = await s().createProject({ name: "Casa" });
    await s().createTask({ title: "Lavar louça", projectId: project!.id });
    s().setView({ kind: "project", projectId: project!.id });

    await s().deleteProject(project!.id);
    expect(s().tasks[0].projectId).toBeNull();
    expect(s().view).toEqual({ kind: "today" });
  });

  it("excluir tag remove das tarefas e do filtro", async () => {
    const { s } = setup();
    const tag = await s().createTag({ name: "urgente" });
    await s().createTask({ title: "x", tagIds: [tag!.id] });
    s().setFilters({ tagId: tag!.id });

    await s().deleteTag(tag!.id);
    expect(s().tasks[0].tagIds).toEqual([]);
    expect(s().filters.tagId).toBeNull();
  });

  it("rotinas: criar gera a tarefa de hoje; pausar remove; excluir limpa", async () => {
    const { s } = setup();
    const routine = await s().createRoutine({ title: "Beber água", weekdays: 127 });
    expect(s().routines).toHaveLength(1);
    expect(s().tasks).toMatchObject([{ title: "Beber água", routineId: routine!.id }]);

    await s().materializeRoutines(s().tasks[0].dueDate!);
    expect(s().tasks).toHaveLength(1); // não duplica

    await s().updateRoutine(routine!.id, { title: "Beber 2L de água", weekdays: 127 });
    expect(s().tasks[0].title).toBe("Beber 2L de água");

    await s().toggleRoutine(routine!.id);
    expect(s().routines[0].active).toBe(false);
    expect(s().tasks).toHaveLength(0);

    await s().deleteRoutine(routine!.id);
    expect(s().routines).toHaveLength(0);
  });

  it("guarda a mensagem de erro em vez de lançar", async () => {
    const { s } = setup();
    const result = await s().createTask({ title: "   " });
    expect(result).toBeUndefined();
    expect(s().error).toMatch(/obrigatório/);
    s().clearError();
    expect(s().error).toBeNull();
  });
});
