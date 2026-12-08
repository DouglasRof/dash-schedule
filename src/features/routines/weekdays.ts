// Dias da semana de uma rotina, em bits: 1 = segunda, 2 = terça … 64 = domingo.
import { parseISODate } from "@/utils/date";

export const WEEKDAYS = [
  { bit: 1, short: "S", label: "Seg", name: "segunda" },
  { bit: 2, short: "T", label: "Ter", name: "terça" },
  { bit: 4, short: "Q", label: "Qua", name: "quarta" },
  { bit: 8, short: "Q", label: "Qui", name: "quinta" },
  { bit: 16, short: "S", label: "Sex", name: "sexta" },
  { bit: 32, short: "S", label: "Sáb", name: "sábado" },
  { bit: 64, short: "D", label: "Dom", name: "domingo" },
] as const;

export const EVERY_DAY = 127;
export const WORKDAYS = 0b0011111;
export const WEEKEND = 0b1100000;

export const presets = [
  { label: "Todo dia", mask: EVERY_DAY },
  { label: "Dias úteis", mask: WORKDAYS },
  { label: "Fim de semana", mask: WEEKEND },
] as const;

/** Bit do dia da semana de uma data `YYYY-MM-DD`. */
export function weekdayBit(iso: string): number {
  const sundayFirst = parseISODate(iso).getDay();
  return 1 << ((sundayFirst + 6) % 7);
}

export const fallsOn = (mask: number, iso: string) => (mask & weekdayBit(iso)) !== 0;

/** "Todo dia", "Dias úteis", "Seg a Qua", "Seg, Qua e Sex"… */
export function describeWeekdays(mask: number): string {
  const preset = presets.find((p) => p.mask === mask);
  if (preset) return preset.label;
  const days = WEEKDAYS.filter((d) => mask & d.bit);
  if (days.length === 0) return "Nenhum dia";
  // Sequência contínua de 3 ou mais dias: "Seg a Qua"
  const first = WEEKDAYS.indexOf(days[0]);
  const contiguous = days.every((d, i) => WEEKDAYS[first + i] === d);
  if (contiguous && days.length >= 3) return `${days[0].label} a ${days[days.length - 1].label}`;
  const labels = days.map((d) => d.label);
  return labels.length === 1
    ? labels[0]
    : `${labels.slice(0, -1).join(", ")} e ${labels[labels.length - 1]}`;
}
