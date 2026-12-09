import { CalendarDays, ListChecks, Repeat } from "lucide-react";
import { Checkbox } from "@/components/Checkbox";
import type { Project, Tag, Task } from "@/types";
import { formatDue, type DueTone } from "@/utils/date";
import { priorityColor } from "./priority";
import { checklistProgress, isDone } from "./selectors";

const toneClass: Record<DueTone, string> = {
  overdue: "text-red-500",
  today: "text-accent",
  soon: "text-amber-600 dark:text-amber-500",
  later: "text-neutral-500",
};

interface TaskItemProps {
  task: Task;
  project?: Project;
  tags: Tag[];
  today: string;
  selected: boolean;
  onSelect: () => void;
  onToggle: () => void;
}

export function TaskItem({
  task,
  project,
  tags,
  today,
  selected,
  onSelect,
  onToggle,
}: TaskItemProps) {
  const done = isDone(task);
  const progress = checklistProgress(task);
  const due = task.dueDate && !done ? formatDue(task.dueDate, today) : null;
  const hasMeta = due || progress.total > 0 || project || tags.length > 0 || task.routineId;

  return (
    <li
      onClick={onSelect}
      aria-selected={selected}
      data-task-id={task.id}
      className={`group flex cursor-pointer gap-3 rounded-lg px-3 py-2.5 transition-[background-color,opacity] duration-300 ${
        done ? "opacity-70" : ""
      } ${selected ? "bg-accent/10" : "hover:bg-neutral-100 dark:hover:bg-neutral-800/60"}`}
    >
      <div className="pt-0.5">
        <Checkbox
          checked={done}
          onChange={onToggle}
          label={done ? `Reabrir "${task.title}"` : `Concluir "${task.title}"`}
          color={priorityColor(task.priority)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm ${done ? "text-neutral-400 line-through" : ""}`}>
          {task.title}
        </p>
        {hasMeta && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
            {due && (
              <span className={`flex items-center gap-1 ${toneClass[due.tone]}`}>
                <CalendarDays className="size-3" />
                {due.label}
              </span>
            )}
            {task.routineId !== null && (
              <span className="flex items-center gap-1" title="Rotina">
                <Repeat className="size-3" />
                Rotina
              </span>
            )}
            {progress.total > 0 && (
              <span className="flex items-center gap-1">
                <ListChecks className="size-3" />
                {progress.done}/{progress.total}
              </span>
            )}
            {project && (
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: project.color }} />
                {project.name}
              </span>
            )}
            {tags.map((tag) => (
              <span key={tag.id} style={{ color: tag.color }}>
                #{tag.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
