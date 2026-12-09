// Agenda dos hábitos de saúde: quais horários existem num dia e o estado de cada um.
import type { HealthDose, HealthHabit } from "@/types";
import { addDays } from "@/utils/date";
import { fallsOn } from "@/features/routines/weekdays";

export type SlotStatus = "taken" | "due" | "upcoming";

export interface Slot {
  habit: HealthHabit;
  time: string;
  status: SlotStatus;
}

const doseKey = (habitId: number, date: string, time: string) => `${habitId}|${date}|${time}`;

export function takenSet(doses: HealthDose[]): Set<string> {
  return new Set(doses.map((d) => doseKey(d.habitId, d.date, d.time)));
}

/** Hora atual "HH:MM" (local). */
export function nowTime(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * Horários do dia, em ordem. Um horário fica "due" (aparece para marcar) quando a
 * hora chega e continua até ser marcado; antes disso é "upcoming".
 */
export function daySlots(
  habits: HealthHabit[],
  doses: HealthDose[],
  date: string,
  now: string,
): Slot[] {
  const taken = takenSet(doses);
  const slots: Slot[] = [];
  for (const habit of habits) {
    if (!habit.active || !fallsOn(habit.weekdays, date)) continue;
    for (const time of habit.times) {
      const status: SlotStatus = taken.has(doseKey(habit.id, date, time))
        ? "taken"
        : time <= now
          ? "due"
          : "upcoming";
      slots.push({ habit, time, status });
    }
  }
  return slots.sort(
    (a, b) => a.time.localeCompare(b.time) || a.habit.name.localeCompare(b.habit.name),
  );
}

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Ponto médio entre dois horários ("09:00" e "14:00" → "11:30"). */
export const midpoint = (a: string, b: string) =>
  fromMinutes(Math.floor((toMinutes(a) + toMinutes(b)) / 2));

export interface ActiveSlot {
  habit: HealthHabit;
  time: string;
  taken: boolean;
  /** Passou da hora e não foi marcado */
  late: boolean;
}

/**
 * A "tarefa" de saúde de cada hábito agora: o horário do período atual. Cada
 * horário vale do meio do caminho desde o anterior até o meio do caminho até o
 * próximo (o primeiro desde 00:00, o último até 24:00). Assim dá para marcar
 * antes da hora (o lembrete não toca) e, depois do meio do caminho, aparece o
 * próximo horário.
 */
export function activeSlots(
  habits: HealthHabit[],
  doses: HealthDose[],
  date: string,
  now: string,
): ActiveSlot[] {
  const taken = takenSet(doses);
  const result: ActiveSlot[] = [];
  for (const habit of habits) {
    if (!habit.active || !fallsOn(habit.weekdays, date) || habit.times.length === 0) continue;
    const { times } = habit;
    const index = times.findIndex((time, i) => {
      const start = i === 0 ? "00:00" : midpoint(times[i - 1], time);
      const end = i === times.length - 1 ? "24:00" : midpoint(time, times[i + 1]);
      return start <= now && now < end;
    });
    if (index === -1) continue;
    const time = times[index];
    const isTaken = taken.has(doseKey(habit.id, date, time));
    result.push({ habit, time, taken: isTaken, late: !isTaken && time < now });
  }
  // Pendentes primeiro (pela hora), feitos no fim, como nas tarefas
  return result.sort((a, b) => Number(a.taken) - Number(b.taken) || a.time.localeCompare(b.time));
}

/** Quantos hábitos têm a tarefa do período atual pendente (contadores da barra e da ilha). */
export const pendingHealthCount = (
  habits: HealthHabit[],
  doses: HealthDose[],
  date: string,
  now: string,
) => activeSlots(habits, doses, date, now).filter((s) => !s.taken).length;

/** Próximo horário ainda não chegado, se houver. */
export const nextUpcoming = (slots: Slot[]) => slots.find((s) => s.status === "upcoming") ?? null;

export interface HabitAdherence {
  habit: HealthHabit;
  done: number;
  expected: number;
}

/**
 * Horários cumpridos nos últimos `days` dias (de hoje para trás). Horários de
 * hoje que ainda não chegaram não contam.
 */
export function healthAdherence(
  habits: HealthHabit[],
  doses: HealthDose[],
  today: string,
  now: string,
  days = 7,
): HabitAdherence[] {
  const taken = takenSet(doses);
  return habits
    .map((habit) => {
      let done = 0;
      let expected = 0;
      for (let i = 0; i < days; i++) {
        const date = addDays(today, -i);
        if (!fallsOn(habit.weekdays, date) || date < habit.createdAt.slice(0, 10)) continue;
        for (const time of habit.times) {
          const isTaken = taken.has(doseKey(habit.id, date, time));
          if (date === today && time > now && !isTaken) continue;
          expected++;
          if (isTaken) done++;
        }
      }
      return { habit, done, expected };
    })
    .filter((a) => a.expected > 0);
}

/** Sugestões de horários. */
export const timePresets = [
  { label: "Manhã, tarde e noite", times: ["09:00", "14:00", "19:00"] },
  {
    label: "A cada 2 h (8h–20h)",
    times: ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"],
  },
  { label: "12 em 12 h", times: ["08:00", "20:00"] },
  { label: "1 vez ao dia", times: ["09:00"] },
];
