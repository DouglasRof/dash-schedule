import { addDays, daysBetween, formatDue, parseISODate, toISODate } from "@/utils/date";

describe("date utils", () => {
  it("formata data local como YYYY-MM-DD", () => {
    expect(toISODate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("soma dias atravessando mês e ano", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("calcula diferença em dias", () => {
    expect(daysBetween("2026-12-08", "2026-12-15")).toBe(7);
    expect(daysBetween("2026-12-08", "2026-12-01")).toBe(-7);
  });

  it("parseISODate ida e volta", () => {
    expect(toISODate(parseISODate("2028-02-29"))).toBe("2028-02-29");
  });

  describe("formatDue", () => {
    const today = "2026-12-08"; // terça-feira

    it.each([
      ["2026-12-08", "Hoje", "today"],
      ["2026-12-09", "Amanhã", "soon"],
      ["2026-12-07", "Ontem", "overdue"],
      ["2026-12-11", "sexta-feira", "soon"],
    ])("%s → %s", (iso, label, tone) => {
      expect(formatDue(iso, today)).toEqual({ label, tone });
    });

    it("datas distantes e atrasadas mostram dia e mês", () => {
      expect(formatDue("2026-12-25", today).tone).toBe("later");
      expect(formatDue("2026-12-01", today).tone).toBe("overdue");
      expect(formatDue("2026-12-25", today).label).toMatch(/25/);
    });
  });
});
