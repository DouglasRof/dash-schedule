import { useEffect } from "react";
import { daySlots } from "@/features/health/schedule";
import { notify } from "@/services/notify";
import type { HealthDose, HealthHabit } from "@/types";

/** Avisa até 15 min depois do horário (ex.: o PC estava em suspensão na hora exata). */
const LATE_WINDOW_MINUTES = 15;

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/**
 * Notificação em cada horário dos hábitos de saúde (como lembrete de remédio).
 * Cada horário avisa uma vez; roda só na janela principal.
 */
export function useHealthReminders(
  habits: HealthHabit[],
  doses: HealthDose[],
  today: string,
  now: string,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const key = `healthNotified:${today}`;
    const notified = new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]"));
    let changed = false;
    for (const { habit, time, status } of daySlots(habits, doses, today, now)) {
      const id = `${habit.id}@${time}`;
      if (status !== "due" || notified.has(id)) continue;
      if (minutes(now) - minutes(time) > LATE_WINDOW_MINUTES) continue;
      notified.add(id);
      changed = true;
      void notify(`Hora de: ${habit.name}`, [time, habit.dose].filter(Boolean).join(" · "));
    }
    if (changed) localStorage.setItem(key, JSON.stringify([...notified]));
  }, [habits, doses, today, now, enabled]);
}
