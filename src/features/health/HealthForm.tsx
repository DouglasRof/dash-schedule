import { useState } from "react";
import { X } from "lucide-react";
import { WeekdayPicker } from "@/features/routines/WeekdayPicker";
import { EVERY_DAY } from "@/features/routines/weekdays";
import { useAppStore } from "@/store/appStore";
import type { HealthHabit, HealthKind } from "@/types";
import { HealthIcon } from "./HealthIcon";
import { healthKinds } from "./kinds";
import { timePresets } from "./schedule";

const field =
  "rounded-md bg-neutral-100 px-2.5 py-1.5 text-sm outline-none focus:ring-1 focus:ring-accent dark:bg-neutral-800";

export function HealthForm({ habit, onDone }: { habit?: HealthHabit; onDone: () => void }) {
  const createHabit = useAppStore((s) => s.createHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);
  const [name, setName] = useState(habit?.name ?? "");
  const [kind, setKind] = useState<HealthKind>(habit?.kind ?? "water");
  const [dose, setDose] = useState(habit?.dose ?? "");
  const [times, setTimes] = useState<string[]>(habit?.times ?? ["09:00", "14:00", "19:00"]);
  const [weekdays, setWeekdays] = useState(habit?.weekdays ?? EVERY_DAY);
  const [newTime, setNewTime] = useState("12:00");

  const addTime = () => setTimes([...new Set([...times, newTime])].sort());
  const valid = name.trim() && times.length > 0 && weekdays > 0;

  async function submit() {
    if (!valid) return;
    const input = { name, kind, dose, times, weekdays };
    if (habit) {
      await updateHabit(habit.id, input);
      onDone();
    } else if (await createHabit(input)) onDone();
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="radiogroup" aria-label="Tipo">
          {healthKinds.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={kind === k.value}
              onClick={() => {
                setKind(k.value);
                if (!name.trim() && k.value === "water") setName("Beber água");
              }}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                kind === k.value
                  ? "bg-neutral-200 font-medium dark:bg-neutral-700"
                  : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              }`}
            >
              <HealthIcon kind={k.value} className="size-3.5" />
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === "medicine" ? "Nome do remédio" : "Ex.: Beber água, Alongar"}
          aria-label="Nome"
          className={`${field} min-w-48 flex-1`}
        />
        <input
          value={dose}
          onChange={(e) => setDose(e.target.value)}
          placeholder={kind === "medicine" ? "Dose (1 comprimido)" : "Quantidade (500 ml)"}
          aria-label="Dose ou quantidade"
          className={`${field} w-48`}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs text-neutral-500">Horários</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {times.map((t) => (
            <span
              key={t}
              className="flex items-center gap-1 rounded-full bg-neutral-100 py-1 pr-1.5 pl-2.5 text-xs tabular-nums dark:bg-neutral-800"
            >
              {t}
              <button
                type="button"
                aria-label={`Remover ${t}`}
                onClick={() => setTimes(times.filter((x) => x !== t))}
                className="text-neutral-400 hover:text-red-500"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            aria-label="Novo horário"
            className={`${field} py-1 text-xs`}
          />
          <button
            type="button"
            onClick={addTime}
            className="rounded-md px-2 py-1 text-xs text-accent hover:bg-accent/10"
          >
            Adicionar
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {timePresets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setTimes(p.times)}
              className="rounded-md px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <WeekdayPicker value={weekdays} onChange={setWeekdays} />

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!valid}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {habit ? "Salvar" : "Criar hábito"}
        </button>
      </div>
      {times.length === 0 && (
        <p className="text-xs text-red-500">Adicione pelo menos um horário.</p>
      )}
    </form>
  );
}
