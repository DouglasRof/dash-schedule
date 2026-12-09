import { useState } from "react";
import { priorities } from "@/features/tasks/priority";
import { useAppStore } from "@/store/appStore";
import type { Priority, Routine, RoutineInput } from "@/types";
import { presets, WEEKDAYS, WORKDAYS } from "./weekdays";

interface RoutineFormProps {
  /** Rotina a editar; sem ela, o formulário cria uma nova. */
  routine?: Routine;
  onDone: () => void;
}

const field =
  "rounded-md bg-neutral-100 px-2.5 py-1.5 text-sm outline-none focus:ring-1 focus:ring-accent dark:bg-neutral-800";

export function RoutineForm({ routine, onDone }: RoutineFormProps) {
  const projects = useAppStore((s) => s.projects);
  const createRoutine = useAppStore((s) => s.createRoutine);
  const updateRoutine = useAppStore((s) => s.updateRoutine);

  const [title, setTitle] = useState(routine?.title ?? "");
  const [weekdays, setWeekdays] = useState(routine?.weekdays ?? WORKDAYS);
  const [priority, setPriority] = useState<Priority>(routine?.priority ?? 0);
  const [projectId, setProjectId] = useState<number | null>(routine?.projectId ?? null);

  async function submit() {
    if (!title.trim() || weekdays === 0) return;
    const input: RoutineInput = {
      title,
      weekdays,
      priority,
      projectId,
      description: routine?.description ?? "",
      tagIds: routine?.tagIds ?? [],
    };
    if (routine) {
      await updateRoutine(routine.id, input);
      onDone();
    } else if (await createRoutine(input)) {
      setTitle("");
      onDone();
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Ex.: Beber água, Ler e-mails…"
        aria-label="Título da rotina"
        className="bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-neutral-400"
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1" role="group" aria-label="Dias da semana">
          {WEEKDAYS.map((day) => {
            const on = (weekdays & day.bit) !== 0;
            return (
              <button
                key={day.bit}
                type="button"
                aria-pressed={on}
                aria-label={day.name}
                title={day.name}
                onClick={() => setWeekdays(weekdays ^ day.bit)}
                className={`size-7 rounded-full text-xs font-medium transition-colors ${
                  on
                    ? "bg-accent text-white"
                    : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                }`}
              >
                {day.short}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1">
          {presets.map((p) => (
            <button
              key={p.mask}
              type="button"
              onClick={() => setWeekdays(p.mask)}
              className={`rounded-md px-2 py-1 text-xs transition-colors ${
                weekdays === p.mask
                  ? "bg-neutral-200 font-medium dark:bg-neutral-700"
                  : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value) as Priority)}
          aria-label="Prioridade"
          className={field}
        >
          {priorities.map((p) => (
            <option key={p.value} value={p.value}>
              Prioridade: {p.label}
            </option>
          ))}
        </select>
        <select
          value={projectId ?? ""}
          onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : null)}
          aria-label="Projeto"
          className={field}
        >
          <option value="">Sem projeto</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <span className="flex-1" />
        <button
          type="button"
          onClick={onDone}
          className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!title.trim() || weekdays === 0}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {routine ? "Salvar" : "Criar rotina"}
        </button>
      </div>
      {weekdays === 0 && <p className="text-xs text-red-500">Escolha pelo menos um dia.</p>}
    </form>
  );
}
