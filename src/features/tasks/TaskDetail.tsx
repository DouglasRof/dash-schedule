import { useState } from "react";
import { Plus, Repeat, Timer, Trash2, X } from "lucide-react";
import { Checkbox } from "@/components/Checkbox";
import { PomodoroChip } from "@/features/pomodoro/PomodoroChip";
import { useAppStore } from "@/store/appStore";
import type { Task } from "@/types";
import { ChecklistEditor } from "./ChecklistEditor";
import { priorities } from "./priority";
import { isDone } from "./selectors";

const label = "mb-1.5 block text-xs font-medium text-neutral-500";
const field =
  "w-full rounded-md bg-neutral-100 px-2.5 py-1.5 text-sm outline-none focus:ring-1 focus:ring-accent dark:bg-neutral-800";

/** Painel lateral de edição. Use `key={task.id}` para resetar ao trocar de tarefa. */
export function TaskDetail({ task }: { task: Task }) {
  const projects = useAppStore((s) => s.projects);
  const tags = useAppStore((s) => s.tags);
  const updateTask = useAppStore((s) => s.updateTask);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const createTag = useAppStore((s) => s.createTag);
  const selectTask = useAppStore((s) => s.selectTask);
  const setView = useAppStore((s) => s.setView);
  const routine = useAppStore((s) => s.routines.find((r) => r.id === task.routineId));
  const startPomodoro = useAppStore((s) => s.startPomodoro);
  const inFocus = useAppStore(
    (s) =>
      s.pomodoro.taskId === task.id && s.pomodoro.status !== "idle" && s.pomodoro.phase === "focus",
  );

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [newTag, setNewTag] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const done = isDone(task);

  const toggleTag = (tagId: number) =>
    updateTask(task.id, {
      tagIds: task.tagIds.includes(tagId)
        ? task.tagIds.filter((id) => id !== tagId)
        : [...task.tagIds, tagId],
    });

  return (
    <aside
      aria-label="Detalhes da tarefa"
      className="flex w-80 shrink-0 flex-col border-l border-neutral-200 dark:border-neutral-800"
    >
      <header className="flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => void toggleTask(task.id)}
          className="text-xs text-neutral-500 hover:text-accent"
        >
          {done ? "Reabrir tarefa" : "Marcar como concluída"}
        </button>
        <button
          type="button"
          onClick={() => selectTask(null)}
          aria-label="Fechar detalhes"
          className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
        <div className="flex items-start gap-3">
          <div className="pt-1.5">
            <Checkbox
              checked={done}
              onChange={() => void toggleTask(task.id)}
              label="Concluída"
              color={priorities[task.priority].color}
            />
          </div>
          <textarea
            value={title}
            rows={1}
            aria-label="Título"
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (!title.trim()) setTitle(task.title);
              else if (title.trim() !== task.title) void updateTask(task.id, { title });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            className={`field-sizing-content flex-1 resize-none bg-transparent text-base font-medium outline-none ${
              done ? "text-neutral-400 line-through" : ""
            }`}
          />
        </div>

        {!done &&
          (inFocus ? (
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              Em foco <PomodoroChip />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void startPomodoro(task.id)}
              className="flex items-center justify-center gap-2 rounded-md border border-neutral-200 py-1.5 text-sm text-neutral-600 hover:border-accent hover:text-accent dark:border-neutral-700 dark:text-neutral-300"
            >
              <Timer className="size-4" />
              Focar nesta tarefa (Pomodoro)
            </button>
          ))}

        {routine && (
          <button
            type="button"
            onClick={() => setView({ kind: "routines" })}
            className="flex items-center gap-2 rounded-md bg-neutral-100 px-2.5 py-2 text-left text-xs text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
          >
            <Repeat className="size-3.5 shrink-0" />
            <span>
              Tarefa de hoje da rotina <strong>{routine.title}</strong>. Mudanças aqui valem só para
              hoje; para mudar todos os dias, edite a rotina.
            </span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="due-date">
              Vencimento
            </label>
            <input
              id="due-date"
              type="date"
              value={task.dueDate ?? ""}
              onChange={(e) => void updateTask(task.id, { dueDate: e.target.value || null })}
              className={field}
            />
          </div>
          <div>
            <label className={label} htmlFor="project">
              Projeto
            </label>
            <select
              id="project"
              value={task.projectId ?? ""}
              onChange={(e) =>
                void updateTask(task.id, {
                  projectId: e.target.value ? Number(e.target.value) : null,
                })
              }
              className={field}
            >
              <option value="">Sem projeto</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className={label}>Prioridade</span>
          <div className="flex gap-1" role="radiogroup" aria-label="Prioridade">
            {priorities.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={task.priority === p.value}
                onClick={() => void updateTask(task.id, { priority: p.value })}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs transition-colors ${
                  task.priority === p.value
                    ? "bg-neutral-200 font-medium dark:bg-neutral-700"
                    : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                }`}
              >
                {p.color && (
                  <span className="size-2 rounded-full" style={{ background: p.color }} />
                )}
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={label}>Tags</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.map((tag) => {
              const active = task.tagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void toggleTag(tag.id)}
                  style={
                    active
                      ? { background: tag.color, borderColor: tag.color }
                      : { color: tag.color }
                  }
                  className={`rounded-full border px-2 py-0.5 text-xs ${
                    active ? "text-white" : "border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  #{tag.name}
                </button>
              );
            })}
            <form
              className="flex items-center gap-1"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTag.trim()) return;
                const tag = await createTag({ name: newTag.replace(/^#/, "") });
                if (tag) {
                  setNewTag("");
                  await updateTask(task.id, { tagIds: [...task.tagIds, tag.id] });
                }
              }}
            >
              <Plus className="size-3 text-neutral-400" />
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="nova tag"
                aria-label="Nova tag"
                className="w-20 bg-transparent text-xs outline-none placeholder:text-neutral-400"
              />
            </form>
          </div>
        </div>

        <div>
          <label className={label} htmlFor="description">
            Notas
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() =>
              description.trim() !== task.description && void updateTask(task.id, { description })
            }
            rows={3}
            placeholder="Adicionar notas…"
            className={`${field} resize-y`}
          />
        </div>

        <ChecklistEditor task={task} />
      </div>

      <footer className="flex items-center justify-between border-t border-neutral-200 px-4 py-2.5 text-xs text-neutral-400 dark:border-neutral-800">
        <span>Criada em {new Date(task.createdAt).toLocaleDateString("pt-BR")}</span>
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void deleteTask(task.id)}
              className="font-medium text-red-500"
            >
              Excluir
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Excluir tarefa"
            className="hover:text-red-500"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </footer>
    </aside>
  );
}
