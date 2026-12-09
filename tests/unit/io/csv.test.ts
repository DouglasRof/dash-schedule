import { detectDelimiter, parseCsv, toCsv } from "@/features/io/csv";

describe("csv", () => {
  it("detecta ; (Excel pt-BR), vírgula e tab", () => {
    expect(detectDelimiter("Título;Projeto\na;b")).toBe(";");
    expect(detectDelimiter("title,project")).toBe(",");
    expect(detectDelimiter("a\tb")).toBe("\t");
  });

  it("lida com aspas, separador e quebra de linha dentro do campo, BOM e CRLF", () => {
    const text =
      '\uFEFFTítulo;Notas\r\n"Ligar; urgente";"linha 1\nlinha 2"\r\n"Dizer ""oi""";\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ["Título", "Notas"],
      ["Ligar; urgente", "linha 1\nlinha 2"],
      ['Dizer "oi"', ""],
    ]);
  });

  it("ida e volta", () => {
    const rows = [["a;b", 'c"d', "e\nf", "g"]];
    expect(parseCsv(toCsv(rows, ";"), ";")).toEqual(rows);
  });
});
