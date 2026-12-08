import { useMemo, useState } from "react";
import { Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { routineAdherence } from "@/features/stats/stats";
import { priorityColor } from "@/features/tasks/priority";
import { useAppStore } from "@/store/appStore";
import type { Routine } from "@/types";
import { RoutineForm } from "./RoutineForm";
import { describeWeekdays, fallsOn } from "./weekdays";

export function RoutinesView({ today }: { today: string }) {
  const routines = useAppStore((s) => s.routines);
  const tasks = useAppStore((s) => s.tasks);
  const [creating, setCreating] = useState(false);

  const adherence = useMemo(
    () => new Map(routineAdherence(tasks, routines, today).map((a) => [a.routine.id, a])),
    [tasks, routines, today],
  );

  return (
    <div className="flex flex-col gap-3">
      {creating ? (
        <RoutineForm onDone={() => setCreating(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-3 rounded-lg border border-dashed border-neutral-300 px-3 py-2.5 text-sm text-neutral-500 hover:border-accent hover:text-accent dark:border-neutral-700"
        >
          <Plus className="size-4" />
          Nova rotina
        </button>
      )}

      {routines.length === 0 && !creating && (
        <div className="py-12 text-center text-sm text-neutral-400">
          <Repeat className="mx-auto mb-3 size-6" />
          Rotinas criam uma tarefa nos dias escolhidos.
          <br />
          Ex.: "Beber água" de segunda a sexta.
        </div>
      )}

      <ul className="flex flex-col gap-1" aria-label="Rotinas">
        {routines.map((routine) => (
          <RoutineRow
            key={routine.id}
            routine={routine}
            today={today}
            adherence={adherence.get(routine.id)}
          />
        ))}
      </ul>
    </div>
  );
}

interface RoutineRowProps {
  routine: Routine;
  today: string;
  adherence?: { done: number; total: number };
}

function RoutineRow({ routine, today, adherence }: RoutineRowProps) {
  const project = useAppStore((s) => s.projects.find((p) => p.id === routine.projectId));
  const toggleRoutine = useAppStore((s) => s.toggleRoutine);
  const deleteRoutine = useAppStore((s) => s.deleteRoutine);
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");

  if (mode === "edit") {
    return (
      <li>
        <RoutineForm routine={routine} onDone={() => setMode("view")} />
      </li>
    );
  }

  const color = priorityColor(routine.priority);
  return (
    <li
      className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-opacity hover:bg-neutral-100 dark:hover:bg-neutral-800/60 ${
        routine.active ? "" : "opacity-50"
      }`}
    >
      <Repeat className="size-4 shrink-0" style={{ color: color ?? "var(--color-neutral-400)" }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{routine.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-neutral-500">
          <span>{describeWeekdays(routine.weekdays)}</span>
          {routine.active && fallsOn(routine.weekdays, today) && (
            <span className="text-accent">Hoje</span>
          )}
          {project && (
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: project.color }} />
              {project.name}
            </span>
          )}
          {adherence && (
            <span title="Dias cumpridos nos últimos 7 dias">
              {adherence.done}/{adherence.total} nos últimos 7 dias
            </span>
          )}
          {!routine.active && <span>Pausada</span>}
        </div>
      </div>

      {mode === "confirm" ? (
        <span className="flex items-center gap-2 text-xs">
          Excluir?
          <button
            type="button"
            className="font-medium text-red-500"
            onClick={() => void deleteRoutine(routine.id)}
          >
            Sim
          </button>
          <button type="button" onClick={() => setMode("view")}>
            Não
          </button>
        </span>
      ) : (
        <>
          <span className="hidden items-center gap-1.5 text-neutral-400 group-hover:flex [&>button:hover]:text-neutral-700 dark:[&>button:hover]:text-neutral-200">
            <button
              type="button"
              aria-label={`Editar ${routine.title}`}
              onClick={() => setMode("edit")}
            >
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Excluir ${routine.title}`}
              onClick={() => setMode("confirm")}
            >
              <Trash2 className="size-3.5" />
            </button>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={routine.active}
            aria-label={routine.active ? `Pausar ${routine.title}` : `Retomar ${routine.title}`}
            onClick={() => void toggleRoutine(routine.id)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
              routine.active ? "bg-accent" : "bg-neutral-300 dark:bg-neutral-600"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${
                routine.active ? "translate-x-4" : ""
              }`}
            />
          </button>
        </>
      )}
    </li>
  );
}
