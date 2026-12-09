import { useMemo } from "react";
import { Checkbox } from "@/components/Checkbox";
import { useAppStore } from "@/store/appStore";
import { HealthIcon } from "./HealthIcon";
import { daySlots, nextUpcoming } from "./schedule";

/**
 * Horários de saúde que já chegaram e ainda não foram marcados (aparecem em Hoje
 * e no painel flutuante). Marcou, some; no próximo horário aparece o seguinte.
 */
export function HealthDue({
  today,
  now,
  compact = false,
}: {
  today: string;
  now: string;
  compact?: boolean;
}) {
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const toggleDose = useAppStore((s) => s.toggleDose);

  const slots = useMemo(() => daySlots(habits, doses, today, now), [habits, doses, today, now]);
  const due = slots.filter((s) => s.status === "due");
  const next = nextUpcoming(slots);
  if (due.length === 0 && !next) return null;

  return (
    <section aria-label="Saúde agora" className={compact ? "mb-1" : "mb-3"}>
      {!compact && <h3 className="mb-1 px-3 text-xs font-medium text-neutral-400">Saúde</h3>}
      <ul className="flex flex-col gap-0.5">
        {due.map(({ habit, time }) => (
          <li
            key={`${habit.id}-${time}`}
            className={`flex items-center gap-3 rounded-lg ${compact ? "px-1.5 py-1.5" : "px-3 py-2"} hover:bg-neutral-100 dark:hover:bg-neutral-800/60`}
          >
            <Checkbox
              checked={false}
              label={`Feito: ${habit.name} das ${time}`}
              onChange={() => void toggleDose(habit.id, today, time)}
            />
            <HealthIcon kind={habit.kind} />
            <span className="truncate text-sm">{habit.name}</span>
            <span className="text-xs text-neutral-500">
              {time}
              {habit.dose && ` · ${habit.dose}`}
            </span>
          </li>
        ))}
      </ul>
      {next && (
        <p className={`text-xs text-neutral-400 ${compact ? "px-1.5" : "px-3"} pt-1`}>
          Próximo: {next.habit.name} às {next.time}
        </p>
      )}
    </section>
  );
}
