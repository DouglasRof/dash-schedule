import { describeWeekdays, fallsOn, weekdayBit, WORKDAYS } from "@/features/routines/weekdays";

describe("weekdays", () => {
  it("bit do dia da semana", () => {
    expect(weekdayBit("2026-12-07")).toBe(1); // segunda
    expect(weekdayBit("2026-12-12")).toBe(32); // sábado
    expect(weekdayBit("2026-12-13")).toBe(64); // domingo
  });

  it("fallsOn", () => {
    expect(fallsOn(WORKDAYS, "2026-12-11")).toBe(true); // sexta
    expect(fallsOn(WORKDAYS, "2026-12-12")).toBe(false); // sábado
  });

  it.each([
    [127, "Todo dia"],
    [0b0011111, "Dias úteis"],
    [0b1100000, "Fim de semana"],
    [0b0000111, "Seg a Qua"],
    [0b0010101, "Seg, Qua e Sex"],
    [0b0000001, "Seg"],
    [0b1000001, "Seg e Dom"],
  ])("descreve %i como %s", (mask, text) => {
    expect(describeWeekdays(mask)).toBe(text);
  });
});
