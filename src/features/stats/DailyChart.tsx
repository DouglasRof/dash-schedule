import { useState } from "react";
import { parseISODate } from "@/utils/date";
import type { DayCount } from "./stats";

const PLOT_HEIGHT = 120;
const weekdayShort = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

const describe = (d: DayCount) =>
  `${weekdayShort.format(parseISODate(d.date))}, ${dayMonth.format(parseISODate(d.date))}: ${
    d.count === 1 ? "1 concluída" : `${d.count} concluídas`
  }`;

/**
 * Colunas: tarefas concluídas por dia. Uma série só (sem legenda); rótulo de
 * valor apenas no maior dia e em hoje; o resto no tooltip e na tabela.
 */
export function DailyChart({ series, today }: { series: DayCount[]; today: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((d) => d.count));
  const maxIndex = series.findIndex((d) => d.count === max);

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div
          className="flex items-end gap-0.5 border-b border-neutral-200 dark:border-neutral-700"
          style={{ height: PLOT_HEIGHT + 20 }}
        >
          {series.map((d, i) => {
            const isToday = d.date === today;
            const showValue = d.count > 0 && (i === maxIndex || isToday);
            return (
              <button
                key={d.date}
                type="button"
                aria-label={describe(d)}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                // Área de toque maior que a coluna: a fatia inteira do dia
                className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none"
              >
                {showValue && (
                  <span className="mb-1 text-[11px] font-medium text-neutral-600 tabular-nums dark:text-neutral-300">
                    {d.count}
                  </span>
                )}
                <span
                  className={`w-full max-w-6 rounded-t transition-opacity ${
                    active !== null && active !== i ? "opacity-40" : ""
                  } ${d.count === 0 ? "bg-transparent" : "bg-accent-chart"}`}
                  style={{ height: (d.count / max) * PLOT_HEIGHT }}
                />
                <span className="pointer-events-none absolute inset-0 rounded group-focus-visible:ring-2 group-focus-visible:ring-accent" />
              </button>
            );
          })}
        </div>

        {active !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-neutral-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
            style={{ left: `${((active + 0.5) / series.length) * 100}%` }}
          >
            <strong className="font-semibold">{series[active].count}</strong>{" "}
            {describe(series[active]).split(": ")[0]}
          </div>
        )}

        <div className="mt-1.5 flex gap-0.5 text-[10px] text-neutral-400">
          {series.map((d, i) => (
            <span key={d.date} className="flex-1 text-center tabular-nums">
              {d.date === today
                ? "Hoje"
                : i % 2 === series.length % 2
                  ? parseISODate(d.date).getDate()
                  : ""}
            </span>
          ))}
        </div>
      </div>

      <details className="text-xs text-neutral-500">
        <summary className="cursor-pointer select-none hover:text-neutral-700 dark:hover:text-neutral-300">
          Ver tabela
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-neutral-400">
              <th className="py-1 font-normal">Dia</th>
              <th className="py-1 text-right font-normal">Concluídas</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {series.map((d) => (
              <tr key={d.date} className="border-t border-neutral-100 dark:border-neutral-800">
                <td className="py-1">{describe(d).split(": ")[0]}</td>
                <td className="py-1 text-right">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
