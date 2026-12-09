import {
  activeSlots,
  daySlots,
  healthAdherence,
  midpoint,
  nextUpcoming,
  nowTime,
} from "@/features/health/schedule";
import type { HealthDose, HealthHabit } from "@/types";

const today = "2026-12-09"; // quarta

const habit = (overrides: Partial<HealthHabit> = {}): HealthHabit => ({
  id: 1,
  name: "Beber água",
  kind: "water",
  dose: "500 ml",
  times: ["09:00", "14:00", "18:00"],
  weekdays: 127,
  active: true,
  createdAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

const dose = (habitId: number, date: string, time: string): HealthDose => ({
  id: Math.random(),
  habitId,
  date,
  time,
  takenAt: "",
});

describe("daySlots", () => {
  it("horário só fica 'due' quando a hora chega; marcado vira 'taken'", () => {
    const slots = daySlots([habit()], [dose(1, today, "09:00")], today, "14:30");
    expect(slots.map((s) => [s.time, s.status])).toEqual([
      ["09:00", "taken"],
      ["14:00", "due"],
      ["18:00", "upcoming"],
    ]);
    expect(nextUpcoming(slots)?.time).toBe("18:00");
  });

  it("ignora pausados e dias fora da agenda; ordena entre hábitos", () => {
    const med = habit({ id: 2, name: "Remédio", kind: "medicine", times: ["08:00", "20:00"] });
    const weekend = habit({ id: 3, name: "Fim de semana", weekdays: 0b1100000 });
    const paused = habit({ id: 4, active: false });
    const slots = daySlots([habit(), med, weekend, paused], [], today, "10:00");
    expect(slots.map((s) => `${s.time} ${s.habit.name}`)).toEqual([
      "08:00 Remédio",
      "09:00 Beber água",
      "14:00 Beber água",
      "18:00 Beber água",
      "20:00 Remédio",
    ]);
  });
});

describe("healthAdherence", () => {
  it("conta dias passados e, hoje, só horários já chegados (ou feitos)", () => {
    const doses = [
      dose(1, "2026-12-08", "09:00"),
      dose(1, "2026-12-08", "14:00"),
      dose(1, today, "09:00"),
    ];
    // janela de 2 dias: ontem 3 esperados (2 feitos); hoje até 10:00 → 1 esperado (feito)
    expect(healthAdherence([habit()], doses, today, "10:00", 2)).toEqual([
      { habit: habit(), done: 3, expected: 4 },
    ]);
  });

  it("não conta dias antes de o hábito existir", () => {
    const h = habit({ createdAt: "2026-12-09T08:00:00Z", times: ["09:00"] });
    expect(healthAdherence([h], [], today, "23:00", 7)).toEqual([
      { habit: h, done: 0, expected: 1 },
    ]);
  });
});

it("nowTime", () => {
  expect(nowTime(new Date(2026, 11, 9, 7, 5))).toBe("07:05");
});

describe("activeSlots (a tarefa de saúde do período atual)", () => {
  const twice = habit({ times: ["09:00", "14:00"] }); // vira às 11:30

  it("antes da hora já aparece, para marcar adiantado", () => {
    expect(activeSlots([twice], [], today, "08:45")).toMatchObject([
      { time: "09:00", taken: false, late: false },
    ]);
  });

  it("marcado antes da hora fica feito até virar o período", () => {
    const doses = [dose(1, today, "09:00")];
    expect(activeSlots([twice], doses, today, "08:46")).toMatchObject([
      { time: "09:00", taken: true },
    ]);
    expect(activeSlots([twice], doses, today, "11:29")).toMatchObject([
      { time: "09:00", taken: true },
    ]);
    // passou do meio do caminho: aparece o da tarde
    expect(activeSlots([twice], doses, today, "11:30")).toMatchObject([
      { time: "14:00", taken: false, late: false },
    ]);
  });

  it("sem marcar depois da hora fica atrasado até virar", () => {
    expect(activeSlots([twice], [], today, "10:00")).toMatchObject([{ time: "09:00", late: true }]);
    expect(activeSlots([twice], [], today, "23:00")).toMatchObject([{ time: "14:00", late: true }]);
  });

  it("pendentes antes dos feitos; ignora dias fora da agenda", () => {
    const med = habit({ id: 2, name: "Remédio", times: ["08:00"] });
    const weekend = habit({ id: 3, weekdays: 0b1100000 });
    const slots = activeSlots([med, twice, weekend], [dose(2, today, "08:00")], today, "08:30");
    expect(slots.map((s) => [s.habit.name, s.time, s.taken])).toEqual([
      ["Beber água", "09:00", false],
      ["Remédio", "08:00", true],
    ]);
  });

  it("ponto médio", () => {
    expect(midpoint("09:00", "14:00")).toBe("11:30");
    expect(midpoint("09:00", "15:00")).toBe("12:00");
    expect(midpoint("08:00", "08:01")).toBe("08:00");
  });
});
