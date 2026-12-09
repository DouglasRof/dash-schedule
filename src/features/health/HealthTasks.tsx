import { useMemo } from "react";
import { Checkbox } from "@/components/Checkbox";
import { useAppStore } from "@/store/appStore";
import { HealthIcon } from "./HealthIcon";
import { activeSlots } from "./schedule";

interface HealthTasksProps {
  today: string;
  now: string;
  /** Linhas menores (painel flutuante) */
  compact?: boolean;
}

/**
 * Os hábitos de saúde como tarefas: uma por hábito, a do período atual (ver
 * `activeSlots`). Marcar antes da hora cancela o lembrete daquele horário.
 */
export function HealthTasks({ today, now, compact = false }: HealthTasksProps) {
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const toggleDose = useAppStore((s) => s.toggleDose);
  const slots = useMemo(() => activeSlots(habits, doses, today, now), [habits, doses, today, now]);
  if (slots.length === 0) return null;

  return (
    <ul aria-label="Saúde agora" className="flex flex-col gap-0.5">
      {slots.map(({ habit, time, taken, late }) => (
        <li
          key={habit.id}
          className={`flex items-center rounded-lg transition-[background-color,opacity] duration-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60 ${
            compact ? "gap-2.5 px-1.5 py-1.5" : "gap-3 px-3 py-2.5"
          } ${taken ? "opacity-70" : ""}`}
        >
          <Checkbox
            checked={taken}
            label={
              taken ? `Desfazer: ${habit.name} das ${time}` : `Feito: ${habit.name} das ${time}`
            }
            onChange={() => void toggleDose(habit.id, today, time)}
          />
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm ${taken ? "text-neutral-400 line-through" : ""}`}>
              {habit.name}
            </p>
            {!compact && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
                <HealthIcon kind={habit.kind} className="size-3" />
                <span className={late ? "text-red-500" : ""}>
                  {time}
                  {late && " · atrasado"}
                </span>
                {habit.dose && <span>· {habit.dose}</span>}
              </p>
            )}
          </div>
          {compact && (
            <span
              className={`flex shrink-0 items-center gap-1 text-xs ${late ? "text-red-500" : "text-neutral-400"}`}
            >
              <HealthIcon kind={habit.kind} className="size-3" />
              {time}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
