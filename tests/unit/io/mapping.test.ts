import { csvToDrafts, guessMapping, readCsv } from "@/features/io/mapping";

const today = "2026-12-08";

describe("planilha → tarefas", () => {
  it("adivinha as colunas pelos cabeçalhos (com ou sem acento, pt/en)", () => {
    const m = guessMapping([
      "Tarefa",
      "Notas",
      "Due Date",
      "Projeto",
      "Etiquetas",
      "Status",
      "Outra",
    ]);
    expect(m).toMatchObject({
      title: 0,
      description: 1,
      dueDate: 2,
      project: 3,
      tags: 4,
      completed: 5,
      priority: -1,
    });
  });

  it("sem cabeçalho de título usa a primeira coluna", () => {
    expect(guessMapping(["Coisa", "Outra"]).title).toBe(0);
  });

  it("converte linhas, ignora sem título e avisa datas inválidas", () => {
    const csv = readCsv(
      [
        "Título;Prioridade;Vencimento;Projeto;Tags;Concluída;Checklist",
        'Pagar luz;Alta;10/12/2026;Casa;"contas; urgente";Não;[x] boleto | [ ] pagar',
        ";;;;;;",
        "Relatório;;31/02/2026;;;Sim;",
      ].join("\n"),
    );
    const { drafts, warnings } = csvToDrafts(csv, guessMapping(csv.headers), today);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({
      title: "Pagar luz",
      priority: 3,
      dueDate: "2026-12-10",
      project: "Casa",
      tags: ["contas", "urgente"],
      completed: false,
      checklist: [
        { title: "boleto", done: true },
        { title: "pagar", done: false },
      ],
    });
    expect(drafts[1]).toMatchObject({ title: "Relatório", dueDate: null, completed: true });
    expect(warnings).toEqual([{ index: 1, message: 'data "31/02/2026" ignorada' }]);
  });
});
