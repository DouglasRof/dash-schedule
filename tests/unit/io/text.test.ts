import { parseTextList, parseTokens } from "@/features/io/text";

const today = "2026-12-08";

describe("lista em texto/Markdown", () => {
  it("extrai #tags, !prioridade e @data", () => {
    expect(parseTokens("Pagar luz #contas !alta @10/12", today)).toEqual({
      title: "Pagar luz",
      tags: ["contas"],
      priority: 3,
      dueDate: "2026-12-10",
    });
    expect(parseTokens("Entregar 2026-12-20 relatório", today).dueDate).toBe("2026-12-20");
    expect(parseTokens("Ligar @amanhã", today).dueDate).toBe("2026-12-09");
    // "!" no meio do texto e "#" sem palavra não são tokens
    expect(parseTokens("Feito! # ok", today).title).toBe("Feito! # ok");
  });

  it("Markdown com títulos, checkboxes e checklist recuado", () => {
    const md = [
      "# Casa",
      "- [ ] Pagar luz #contas",
      "  - [x] Pegar boleto",
      "  - [ ] Pagar no app",
      "- [x] Lavar louça",
      "",
      "---",
      "## Trabalho",
      "1. Enviar relatório !alta",
      "* Responder e-mails",
    ].join("\n");
    const drafts = parseTextList(md, today);
    expect(drafts.map((d) => [d.title, d.project, d.completed])).toEqual([
      ["Pagar luz", "Casa", false],
      ["Lavar louça", "Casa", true],
      ["Enviar relatório", "Trabalho", false],
      ["Responder e-mails", "Trabalho", false],
    ]);
    expect(drafts[0].checklist).toEqual([
      { title: "Pegar boleto", done: true },
      { title: "Pagar no app", done: false },
    ]);
    expect(drafts[2].priority).toBe(3);
  });

  it("texto simples: uma tarefa por linha; títulos podem ser ignorados", () => {
    const drafts = parseTextList("# Lista\nComprar pão\n\nLigar para o banco\n", today, {
      headingsAsProjects: false,
    });
    expect(drafts.map((d) => [d.title, d.project])).toEqual([
      ["Comprar pão", null],
      ["Ligar para o banco", null],
    ]);
  });
});
