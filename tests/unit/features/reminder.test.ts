import { dailyReminder } from "@/features/tasks/reminder";
import type { Task } from "@/types";

const base: Omit<Task, "id" | "title" | "dueDate"> = {
  projectId: null,
  description: "",
  priority: 0,
  completedAt: null,
  createdAt: "",
  updatedAt: "",
  checklist: [],
  tagIds: [],
  routineId: null,
};
const t = (id: number, title: string, dueDate: string | null, done = false): Task => ({
  ...base,
  id,
  title,
  dueDate,
  completedAt: done ? "2026-12-08T10:00:00Z" : null,
});

describe("dailyReminder", () => {
  const today = "2026-12-08";

  it("sem pendências não gera lembrete", () => {
    expect(dailyReminder([t(1, "x", null), t(2, "y", today, true)], today)).toBeNull();
  });

  it("conta tarefas de hoje e atrasadas e mostra até 3", () => {
    const r = dailyReminder(
      [
        t(1, "A", today),
        t(2, "B", "2026-12-07"),
        t(3, "C", today),
        t(4, "D", today),
        t(5, "futura", "2026-12-09"),
      ],
      today,
    );
    expect(r?.title).toBe("Você tem 4 tarefas para hoje (1 atrasada)");
    expect(r?.body).toBe("• A\n• B\n• C");
  });

  it("singular", () => {
    expect(dailyReminder([t(1, "A", today)], today)?.title).toBe("Você tem 1 tarefa para hoje");
  });
});
