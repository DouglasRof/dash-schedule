import {
  checklistProgress,
  countOpen,
  isOverdue,
  emptyFilters,
  matchesFilters,
  selectTasks,
  todayProgress,
  type View,
} from "@/features/tasks/selectors";
import type { Task } from "@/types";

const today = "2026-12-08";
let id = 0;

function task(overrides: Partial<Task> = {}): Task {
  id += 1;
  return {
    id,
    projectId: null,
    title: `Tarefa ${id}`,
    description: "",
    priority: 0,
    dueDate: null,
    completedAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    checklist: [],
    tagIds: [],
    routineId: null,
    ...overrides,
  };
}

// Meio-dia local de hoje, em UTC: cai em "hoje" em qualquer fuso
const completedToday = new Date(2026, 11, 8, 12).toISOString();
const completedYesterday = new Date(2026, 11, 7, 12).toISOString();

const overdue = task({ title: "atrasada", dueDate: "2026-12-07" });
const dueToday = task({ title: "hoje", dueDate: today, priority: 1 });
const dueTodayHigh = task({ title: "hoje alta", dueDate: today, priority: 3 });
const tomorrow = task({ title: "amanhã", dueDate: "2026-12-09", projectId: 1 });
const noDate = task({ title: "sem data", projectId: 1 });
const doneToday = task({ title: "feita hoje", dueDate: today, completedAt: completedToday });
const doneBefore = task({ title: "feita ontem", completedAt: completedYesterday, projectId: 1 });
const all = [noDate, doneBefore, tomorrow, doneToday, dueToday, overdue, dueTodayHigh];

const titles = (view: View) => selectTasks(all, view, emptyFilters, today).map((t) => t.title);

describe("selectTasks", () => {
  it("Hoje: atrasadas e de hoje (por prioridade) + concluídas hoje no fim", () => {
    expect(titles({ kind: "today" })).toEqual(["atrasada", "hoje alta", "hoje", "feita hoje"]);
  });

  it("Próximas: só abertas com data futura", () => {
    expect(titles({ kind: "upcoming" })).toEqual(["amanhã"]);
  });

  it("Todas: abertas, sem data por último", () => {
    expect(titles({ kind: "all" })).toEqual([
      "atrasada",
      "hoje alta",
      "hoje",
      "amanhã",
      "sem data",
    ]);
  });

  it("Concluídas: mais recente primeiro", () => {
    expect(titles({ kind: "completed" })).toEqual(["feita hoje", "feita ontem"]);
  });

  it("Projeto: abertas e depois concluídas", () => {
    expect(titles({ kind: "project", projectId: 1 })).toEqual([
      "amanhã",
      "sem data",
      "feita ontem",
    ]);
  });
});

describe("matchesFilters", () => {
  const t = task({
    title: "Relatório mensal",
    priority: 2,
    tagIds: [5],
    checklist: [{ id: 1, taskId: 0, title: "Gráficos", done: false, position: 0 }],
  });

  it("busca ignora acentos e maiúsculas, inclusive no checklist", () => {
    expect(matchesFilters(t, { ...emptyFilters, search: "RELATORIO" })).toBe(true);
    expect(matchesFilters(t, { ...emptyFilters, search: "graficos" })).toBe(true);
    expect(matchesFilters(t, { ...emptyFilters, search: "xyz" })).toBe(false);
  });

  it("filtra por prioridade e tag", () => {
    expect(matchesFilters(t, { ...emptyFilters, priority: 2, tagId: 5 })).toBe(true);
    expect(matchesFilters(t, { ...emptyFilters, priority: 3 })).toBe(false);
    expect(matchesFilters(t, { ...emptyFilters, tagId: 6 })).toBe(false);
  });
});

describe("contadores", () => {
  it("countOpen ignora concluídas", () => {
    expect(countOpen(all, { kind: "today" }, today)).toBe(3);
    expect(countOpen(all, { kind: "project", projectId: 1 }, today)).toBe(2);
  });

  it("checklistProgress", () => {
    const t = task({
      checklist: [
        { id: 1, taskId: 0, title: "a", done: true, position: 0 },
        { id: 2, taskId: 0, title: "b", done: false, position: 1 },
      ],
    });
    expect(checklistProgress(t)).toEqual({ done: 1, total: 2 });
  });
});

describe("todayProgress", () => {
  it("conta concluídas hoje sobre o total do dia", () => {
    // atrasada, hoje, hoje alta (abertas) + feita hoje
    expect(todayProgress(all, today)).toEqual({ done: 1, total: 4 });
  });
});

describe("rotinas perdidas", () => {
  const missed = task({ title: "água ontem", dueDate: "2026-12-07", routineId: 9 });
  const routineToday = task({ title: "água hoje", dueDate: today, routineId: 9 });

  it("não aparecem nas listas nem contam como atrasadas", () => {
    const list = [missed, routineToday];
    expect(selectTasks(list, { kind: "today" }, emptyFilters, today).map((t) => t.title)).toEqual([
      "água hoje",
    ]);
    expect(selectTasks(list, { kind: "all" }, emptyFilters, today)).toHaveLength(1);
    expect(isOverdue(missed, today)).toBe(false);
  });
});
