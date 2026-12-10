import { presets, WEEKDAYS } from "./weekdays";

/** Botões S T Q Q S S D + atalhos (Todo dia, Dias úteis, Fim de semana). */
export function WeekdayPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (mask: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex gap-1" role="group" aria-label="Dias da semana">
        {WEEKDAYS.map((day) => {
          const on = (value & day.bit) !== 0;
          return (
            <button
              key={day.bit}
              type="button"
              aria-pressed={on}
              aria-label={day.name}
              title={day.name}
              onClick={() => onChange(value ^ day.bit)}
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
            onClick={() => onChange(p.mask)}
            className={`rounded-md px-2 py-1 text-xs transition-colors ${
              value === p.mask
                ? "bg-neutral-200 font-medium dark:bg-neutral-700"
                : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
