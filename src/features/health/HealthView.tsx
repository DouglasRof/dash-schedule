import { useMemo, useState } from "react";
import { Check, HeartPulse, Pencil, Plus, Trash2 } from "lucide-react";
import { ProgressBar } from "@/components/ProgressBar";
import { describeWeekdays } from "@/features/routines/weekdays";
import { useAppStore } from "@/store/appStore";
import type { HealthHabit } from "@/types";
import { HealthForm } from "./HealthForm";
import { HealthIcon } from "./HealthIcon";
import { daySlots, healthAdherence, type Slot } from "./schedule";

export function HealthView({ today, now }: { today: string; now: string }) {
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const [creating, setCreating] = useState(false);

  const slots = useMemo(() => daySlots(habits, doses, today, now), [habits, doses, today, now]);
  const adherence = useMemo(
    () => new Map(healthAdherence(habits, doses, today, now).map((a) => [a.habit.id, a])),
    [habits, doses, today, now],
  );
  const doneToday = slots.filter((s) => s.status === "taken").length;

  return (
    <div className="flex flex-col gap-4">
      {slots.length > 0 && (
        <div className="max-w-md">
          <p className="mb-2 text-sm text-neutral-500">
            {doneToday} de {slots.length} horários feitos hoje
          </p>
          <ProgressBar done={doneToday} total={slots.length} label="Saúde hoje" />
        </div>
      )}

      {creating ? (
        <HealthForm onDone={() => setCreating(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-3 rounded-lg border border-dashed border-neutral-300 px-3 py-2.5 text-sm text-neutral-500 hover:border-accent hover:text-accent dark:border-neutral-700"
        >
          <Plus className="size-4" />
          Novo hábito (água, remédio…)
        </button>
      )}

      {habits.length === 0 && !creating && (
        <div className="py-12 text-center text-sm text-neutral-400">
          <HeartPulse className="mx-auto mb-3 size-6" />
          Cadastre a água do dia ou um remédio com horários.
          <br />
          Cada horário vira uma tarefa em Hoje, que dá para marcar antes da hora.
        </div>
      )}

      <ul className="flex flex-col gap-2" aria-label="Hábitos de saúde">
        {habits.map((habit) => (
          <HabitCard
            key={habit.id}
            habit={habit}
            today={today}
            slots={slots.filter((s) => s.habit.id === habit.id)}
            adherence={adherence.get(habit.id)}
          />
        ))}
      </ul>
    </div>
  );
}

interface HabitCardProps {
  habit: HealthHabit;
  today: string;
  slots: Slot[];
  adherence?: { done: number; expected: number };
}

const slotClass = {
  taken: "bg-accent text-white",
  due: "border border-accent text-accent bg-accent/5",
  upcoming: "border border-neutral-200 text-neutral-400 dark:border-neutral-700",
};

function HabitCard({ habit, today, slots, adherence }: HabitCardProps) {
  const toggleDose = useAppStore((s) => s.toggleDose);
  const toggleHabit = useAppStore((s) => s.toggleHabit);
  const deleteHabit = useAppStore((s) => s.deleteHabit);
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");

  if (mode === "edit") {
    return (
      <li>
        <HealthForm habit={habit} onDone={() => setMode("view")} />
      </li>
    );
  }

  return (
    <li
      className={`group rounded-lg border border-neutral-200 p-3 dark:border-neutral-800 ${habit.active ? "" : "opacity-50"}`}
    >
      <div className="flex items-center gap-3">
        <HealthIcon kind={habit.kind} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {habit.name}
            {habit.dose && <span className="ml-2 font-normal text-neutral-500">{habit.dose}</span>}
          </p>
          <p className="text-xs text-neutral-500">
            {describeWeekdays(habit.weekdays)}
            {adherence && ` · ${adherence.done}/${adherence.expected} nos últimos 7 dias`}
            {!habit.active && " · Pausado"}
          </p>
        </div>

        {mode === "confirm" ? (
          <span className="flex items-center gap-2 text-xs">
            Excluir (e o histórico)?
            <button
              type="button"
              className="font-medium text-red-500"
              onClick={() => void deleteHabit(habit.id)}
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
                aria-label={`Editar ${habit.name}`}
                onClick={() => setMode("edit")}
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Excluir ${habit.name}`}
                onClick={() => setMode("confirm")}
              >
                <Trash2 className="size-3.5" />
              </button>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={habit.active}
              aria-label={habit.active ? `Pausar ${habit.name}` : `Retomar ${habit.name}`}
              onClick={() => void toggleHabit(habit.id)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                habit.active ? "bg-accent" : "bg-neutral-300 dark:bg-neutral-600"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${
                  habit.active ? "translate-x-4" : ""
                }`}
              />
            </button>
          </>
        )}
      </div>

      {slots.length > 0 && (
        <div
          className="mt-3 flex flex-wrap gap-1.5"
          role="group"
          aria-label={`Horários de hoje: ${habit.name}`}
        >
          {slots.map((slot) => (
            <button
              key={slot.time}
              type="button"
              aria-pressed={slot.status === "taken"}
              aria-label={`${habit.name} às ${slot.time}${slot.status === "taken" ? ", feito" : ""}`}
              title={
                slot.status === "upcoming"
                  ? "Ainda não chegou a hora (pode marcar antes)"
                  : undefined
              }
              onClick={() => void toggleDose(habit.id, today, slot.time)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs tabular-nums transition-colors ${slotClass[slot.status]}`}
            >
              {slot.status === "taken" && <Check className="size-3" strokeWidth={3} />}
              {slot.time}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
