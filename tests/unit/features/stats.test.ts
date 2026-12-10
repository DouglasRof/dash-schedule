import {
  completedLastDays,
  dailySeries,
  openByPriority,
  overdueCount,
  projectProgress,
  routineAdherence,
  streak,
} from "@/features/stats/stats";
import type { Project, Routine, Task } from "@/types";

const today = "2026-12-08";
let id = 0;

/** Concluída ao meio-dia local do dia informado. */
const at = (date: string) => new Date(`${date}T12:00:00`).toISOString();

function task(overrides: Partial<Task> = {}): Task {
  id += 1;
  return {
    id,
    projectId: null,
    title: `t${id}`,
    description: "",
    priority: 0,
    dueDate: null,
    completedAt: null,
    createdAt: "",
    updatedAt: "",
    checklist: [],
    tagIds: [],
    routineId: null,
    ...overrides,
  };
}

const done = (date: string, overrides: Partial<Task> = {}) =>
  task({ completedAt: at(date), dueDate: date, ...overrides });

describe("dailySeries / completedLastDays", () => {
  const tasks = [done("2026-12-08"), done("2026-12-08"), done("2026-12-06"), done("2026-11-20")];

  it("conta por dia terminando hoje", () => {
    const series = dailySeries(tasks, today, 3);
    expect(series).toEqual([
      { date: "2026-12-06", count: 1 },
      { date: "2026-12-07", count: 0 },
      { date: "2026-12-08", count: 2 },
    ]);
  });

  it("últimos 7 dias", () => {
    expect(completedLastDays(tasks, today)).toBe(3);
  });
});

describe("streak", () => {
  it("sequência atual e recorde", () => {
    const tasks = [
      done("2026-12-08"),
      done("2026-12-07"),
      done("2026-12-06"),
      // buraco no dia 5
      done("2026-12-04"),
      done("2026-12-03"),
      done("2026-12-02"),
      done("2026-12-01"),
    ];
    expect(streak(tasks, today)).toEqual({ current: 3, best: 4 });
  });

  it("continua viva se hoje ainda não teve conclusão", () => {
    expect(streak([done("2026-12-07"), done("2026-12-06")], today).current).toBe(2);
  });

  it("zera se ontem não teve", () => {
    expect(streak([done("2026-12-06")], today).current).toBe(0);
  });
});

describe("contagens", () => {
  it("atrasadas ignoram rotinas perdidas", () => {
    const tasks = [
      task({ dueDate: "2026-12-07" }),
      task({ dueDate: "2026-12-07", routineId: 1 }),
      task({ dueDate: today }),
    ];
    expect(overdueCount(tasks, today)).toBe(1);
  });

  it("abertas por prioridade", () => {
    const tasks = [
      task({ priority: 3 }),
      task({ priority: 3 }),
      task({ priority: 1 }),
      done(today),
    ];
    expect(openByPriority(tasks, today)).toEqual([
      { priority: 3, count: 2 },
      { priority: 2, count: 0 },
      { priority: 1, count: 1 },
      { priority: 0, count: 0 },
    ]);
  });

  it("progresso por projeto, sem projetos vazios", () => {
    const p = (pid: number, name: string): Project => ({
      id: pid,
      name,
      color: "#000",
      archived: false,
      createdAt: "",
    });
    const tasks = [task({ projectId: 1 }), done(today, { projectId: 1 })];
    expect(projectProgress(tasks, [p(1, "Casa"), p(2, "Vazio")], today)).toEqual([
      { project: p(1, "Casa"), done: 1, total: 2 },
    ]);
  });
});

describe("routineAdherence", () => {
  const routine: Routine = {
    id: 7,
    title: "Água",
    description: "",
    priority: 0,
    projectId: null,
    weekdays: 127,
    active: true,
    createdAt: "",
    tagIds: [],
  };

  it("conta dias passados e hoje só se feita", () => {
    const tasks = [
      done("2026-12-06", { routineId: 7 }),
      task({ dueDate: "2026-12-07", routineId: 7 }), // perdida
      task({ dueDate: today, routineId: 7 }), // hoje, pendente: não conta
      done("2026-11-01", { routineId: 7 }), // fora da janela
    ];
    expect(routineAdherence(tasks, [routine], today)).toEqual([{ routine, done: 1, total: 2 }]);
  });
});
