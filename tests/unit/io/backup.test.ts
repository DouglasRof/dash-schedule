import { parseJsonImport, toBackup, toTasksCsv } from "@/features/io/backup";
import { csvToDrafts, guessMapping, readCsv } from "@/features/io/mapping";
import { findDuplicates } from "@/features/io/duplicates";
import { draft } from "@/features/io/types";
import type { Project, Routine, Tag, Task } from "@/types";

const project: Project = { id: 1, name: "Casa", color: "#10b981", archived: false, createdAt: "" };
const tag: Tag = { id: 2, name: "contas", color: "#ef4444" };
const base: Task = {
  id: 0,
  projectId: null,
  title: "",
  description: "",
  priority: 0,
  dueDate: null,
  completedAt: null,
  createdAt: "",
  updatedAt: "",
  checklist: [],
  tagIds: [],
  routineId: null,
};
const routine: Routine = {
  id: 5,
  title: "Água",
  description: "",
  priority: 0,
  projectId: 1,
  weekdays: 127,
  active: true,
  createdAt: "",
  tagIds: [2],
};
const data = {
  projects: [project],
  tags: [tag],
  routines: [routine],
  tasks: [
    {
      ...base,
      id: 10,
      title: "Pagar luz",
      priority: 3 as const,
      dueDate: "2026-12-10",
      projectId: 1,
      tagIds: [2],
      checklist: [{ id: 1, taskId: 10, title: "boleto", done: true, position: 0 }],
    },
    { ...base, id: 11, title: "Feita", completedAt: "2026-12-01T10:00:00.000Z" },
    // pendente gerada por rotina: fica de fora (a rotina recria)
    { ...base, id: 12, title: "Água", routineId: 5, dueDate: "2026-12-08" },
    // concluída gerada por rotina: entra (histórico)
    { ...base, id: 13, title: "Água", routineId: 5, completedAt: "2026-12-07T10:00:00.000Z" },
  ],
};

describe("backup JSON", () => {
  it("exporta por nome e importa de volta", () => {
    const json = JSON.stringify(toBackup(data, new Date("2026-12-08T00:00:00Z")));
    const payload = parseJsonImport(json);
    expect(payload.projects).toEqual([{ name: "Casa", color: "#10b981" }]);
    expect(payload.tasks.map((t) => t.title)).toEqual(["Pagar luz", "Feita", "Água"]);
    expect(payload.tasks[0]).toMatchObject({
      project: "Casa",
      tags: ["contas"],
      priority: 3,
      checklist: [{ title: "boleto", done: true }],
    });
    expect(payload.tasks[1]).toMatchObject({
      completed: true,
      completedAt: "2026-12-01T10:00:00.000Z",
    });
    expect(payload.routines).toEqual([
      {
        title: "Água",
        description: "",
        priority: 0,
        project: "Casa",
        weekdays: 127,
        tags: ["contas"],
        active: true,
      },
    ]);
  });

  it("aceita backups do tempo em que o app se chamava Task App", () => {
    const old = JSON.stringify({
      format: "task-app-backup",
      version: 1,
      tasks: [{ title: "antiga" }],
    });
    expect(parseJsonImport(old).tasks.map((t) => t.title)).toEqual(["antiga"]);
  });

  it("aceita lista simples e rejeita JSON estranho", () => {
    expect(
      parseJsonImport('[{"title":"a"},{"name":"b"},{"x":1}]').tasks.map((t) => t.title),
    ).toEqual(["a", "b"]);
    expect(() => parseJsonImport("{oops")).toThrow(/JSON válido/);
    expect(() => parseJsonImport('{"foo": 1}')).toThrow(/não reconhecido/);
  });
});

describe("planilha CSV", () => {
  it("exporta e importa de volta", () => {
    const csv = toTasksCsv(data);
    expect(csv.startsWith("\uFEFFTítulo;Descrição;Prioridade")).toBe(true);
    const parsed = readCsv(csv);
    const { drafts } = csvToDrafts(parsed, guessMapping(parsed.headers), "2026-12-08");
    expect(drafts[0]).toMatchObject({
      title: "Pagar luz",
      priority: 3,
      dueDate: "2026-12-10",
      project: "Casa",
      tags: ["contas"],
      checklist: [{ title: "boleto", done: true }],
    });
    expect(drafts.map((d) => d.completed)).toEqual([false, true, true]);
  });
});

describe("duplicadas", () => {
  it("mesmo título (sem acento/caixa) e data; sem data, só o título; repetidas no arquivo", () => {
    const existing = [{ ...base, title: "Pagar Luz", dueDate: "2026-12-10" }];
    const drafts = [
      draft("pagar luz", { dueDate: "2026-12-10" }), // mesma data
      draft("pagar luz", { dueDate: "2026-12-11" }), // outra data: não é duplicada
      draft("Pagar luz"), // sem data: título basta
      draft("Novo"),
      draft("novo"), // repetida no arquivo
    ];
    expect([...findDuplicates(drafts, existing)]).toEqual([0, 2, 4]);
  });
});
