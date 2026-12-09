import { useMemo } from "react";
import { useAppStore } from "@/store/appStore";
import { selectTasks, type View } from "./selectors";
import { TaskItem } from "./TaskItem";

const emptyMessages: Record<View["kind"], string> = {
  today: "Nada para hoje. Aproveite o dia!",
  upcoming: "Nenhuma tarefa com data futura.",
  all: "Nenhuma tarefa aberta.",
  completed: "Nenhuma tarefa concluída ainda.",
  project: "Este projeto ainda não tem tarefas.",
  routines: "",
  stats: "",
  io: "",
  health: "",
  settings: "",
};

export function TaskList({ today, hideEmpty = false }: { today: string; hideEmpty?: boolean }) {
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const tags = useAppStore((s) => s.tags);
  const view = useAppStore((s) => s.view);
  const filters = useAppStore((s) => s.filters);
  const selectedTaskId = useAppStore((s) => s.selectedTaskId);
  const selectTask = useAppStore((s) => s.selectTask);
  const toggleTask = useAppStore((s) => s.toggleTask);

  const visible = useMemo(
    () => selectTasks(tasks, view, filters, today),
    [tasks, view, filters, today],
  );
  const filtering =
    filters.search.trim() !== "" || filters.priority !== null || filters.tagId !== null;

  if (visible.length === 0) {
    if (hideEmpty && !filtering) return null;
    return (
      <p className="py-16 text-center text-sm text-neutral-400">
        {filtering ? "Nenhuma tarefa encontrada com esses filtros." : emptyMessages[view.kind]}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-0.5" aria-label="Tarefas">
      {visible.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          today={today}
          project={
            view.kind === "project" ? undefined : projects.find((p) => p.id === task.projectId)
          }
          tags={tags.filter((t) => task.tagIds.includes(t.id))}
          selected={task.id === selectedTaskId}
          onSelect={() => selectTask(task.id)}
          onToggle={() => void toggleTask(task.id)}
        />
      ))}
    </ul>
  );
}
