import { parseBool, parseDate, parseList, parsePriority } from "@/features/io/values";

const today = "2026-12-08";

describe("valores", () => {
  it.each([
    ["2026-12-10", "2026-12-10"],
    ["2026-12-10T10:00:00Z", "2026-12-10"],
    ["10/12/2026", "2026-12-10"],
    ["10/12/26", "2026-12-10"],
    ["10-12-2026", "2026-12-10"],
    ["5/1", "2026-01-05"],
    ["hoje", today],
    ["Amanhã", "2026-12-09"],
  ])("data %s → %s", (input, expected) => {
    expect(parseDate(input, today)).toBe(expected);
  });

  it("data vazia é undefined, inválida é null", () => {
    expect(parseDate("  ", today)).toBeUndefined();
    expect(parseDate("31/02/2026", today)).toBeNull();
    expect(parseDate("semana que vem", today)).toBeNull();
  });

  it("prioridade", () => {
    expect(parsePriority("Alta")).toBe(3);
    expect(parsePriority("média")).toBe(2);
    expect(parsePriority("low")).toBe(1);
    expect(parsePriority("")).toBe(0);
  });

  it("concluída e listas", () => {
    expect(parseBool("Sim")).toBe(true);
    expect(parseBool("concluída")).toBe(true);
    expect(parseBool("Não")).toBe(false);
    expect(parseList("casa; #urgente, trabalho | x")).toEqual(["casa", "urgente", "trabalho", "x"]);
  });
});
