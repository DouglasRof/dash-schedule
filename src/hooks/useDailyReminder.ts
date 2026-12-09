import { useEffect } from "react";
import { dailyReminder, REMINDER_HOUR } from "@/features/tasks/reminder";
import { isDesktop } from "@/services/desktop";
import { notify } from "@/services/notify";
import type { Task } from "@/types";

const STORAGE_KEY = "lastDailyReminder";

/**
 * Notificação do Windows, uma vez por dia (a partir das 8h), com as tarefas
 * de hoje e atrasadas. Roda só na janela principal.
 */
export function useDailyReminder(tasks: Task[], today: string, loaded: boolean, enabled = true) {
  useEffect(() => {
    if (!loaded || !enabled || !isDesktop()) return;

    async function check() {
      if (localStorage.getItem(STORAGE_KEY) === today) return;
      if (new Date().getHours() < REMINDER_HOUR) return;

      const reminder = dailyReminder(tasks, today);
      localStorage.setItem(STORAGE_KEY, today);
      if (!reminder) return;

      await notify(reminder.title, reminder.body);
    }

    void check();
    const id = setInterval(() => void check(), 60_000);
    return () => clearInterval(id);
  }, [tasks, today, loaded, enabled]);
}
