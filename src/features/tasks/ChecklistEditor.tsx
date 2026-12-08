import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Checkbox } from "@/components/Checkbox";
import { useAppStore } from "@/store/appStore";
import type { Task } from "@/types";
import { checklistProgress } from "./selectors";

export function ChecklistEditor({ task }: { task: Task }) {
  const add = useAppStore((s) => s.addChecklistItem);
  const update = useAppStore((s) => s.updateChecklistItem);
  const remove = useAppStore((s) => s.deleteChecklistItem);
  const [title, setTitle] = useState("");
  const { done, total } = checklistProgress(task);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-neutral-500">
        <span>Checklist</span>
        {total > 0 && (
          <span>
            {done}/{total}
          </span>
        )}
      </div>

      {total > 0 && (
        <div
          className="mb-2 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700"
          role="progressbar"
          aria-label="Progresso do checklist"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
        >
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}

      <ul className="flex flex-col">
        {task.checklist.map((item) => (
          <li key={item.id} className="group flex items-center gap-2 py-1">
            <Checkbox
              size="sm"
              checked={item.done}
              label={item.title}
              onChange={() => void update(task.id, item.id, { done: !item.done })}
            />
            <input
              defaultValue={item.title}
              aria-label="Texto do item"
              onBlur={(e) => {
                const value = e.target.value.trim();
                if (!value) e.target.value = item.title;
                else if (value !== item.title) void update(task.id, item.id, { title: value });
              }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className={`flex-1 bg-transparent text-sm outline-none ${
                item.done ? "text-neutral-400 line-through" : ""
              }`}
            />
            <button
              type="button"
              onClick={() => void remove(task.id, item.id)}
              aria-label={`Excluir item ${item.title}`}
              className="text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-red-500 focus:opacity-100"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <form
        className="mt-1 flex items-center gap-2 py-1"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          await add(task.id, title);
          setTitle("");
        }}
      >
        <Plus className="size-4 text-neutral-400" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Adicionar item"
          aria-label="Novo item do checklist"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
      </form>
    </section>
  );
}
