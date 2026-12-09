import { forwardRef, useState } from "react";
import { Plus } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import type { TaskInput } from "@/types";
import type { View } from "./selectors";

const placeholders: Record<View["kind"], string> = {
  today: "Adicionar tarefa para hoje",
  upcoming: "Adicionar tarefa",
  all: "Adicionar tarefa",
  completed: "Adicionar tarefa",
  project: "Adicionar tarefa ao projeto",
  routines: "Adicionar tarefa",
  stats: "Adicionar tarefa",
  io: "Adicionar tarefa",
  health: "Adicionar tarefa",
  settings: "Adicionar tarefa",
};

/** Campo de adição rápida: digite e Enter. Herda o contexto da visão atual. */
export const QuickAdd = forwardRef<HTMLInputElement, { today: string }>(function QuickAdd(
  { today },
  ref,
) {
  const view = useAppStore((s) => s.view);
  const createTask = useAppStore((s) => s.createTask);
  const importPastedText = useAppStore((s) => s.importPastedText);
  const [title, setTitle] = useState("");

  async function submit() {
    if (!title.trim()) return;
    const input: TaskInput = { title };
    if (view.kind === "today") input.dueDate = today;
    if (view.kind === "project") input.projectId = view.projectId;
    const created = await createTask(input);
    if (created) setTitle("");
  }

  return (
    <form
      className="flex items-center gap-3 rounded-lg border border-neutral-200 px-3 py-2 focus-within:border-accent dark:border-neutral-700"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Plus className="size-4 text-neutral-400" />
      <input
        ref={ref}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onPaste={(e) => {
          // Colou uma lista (várias linhas): abre a importação com prévia
          const text = e.clipboardData.getData("text");
          if (text.split(/\r?\n/).filter((l) => l.trim()).length > 1) {
            e.preventDefault();
            importPastedText(text);
          }
        }}
        placeholder={placeholders[view.kind]}
        aria-label="Nova tarefa"
        className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
      />
    </form>
  );
});
