import type { ReactNode } from "react";
import { useMemo } from "react";
import { ProgressBar } from "@/components/ProgressBar";
import { priorities } from "@/features/tasks/priority";
import { healthAdherence } from "@/features/health/schedule";
import { todayProgress } from "@/features/tasks/selectors";
import { useNow } from "@/hooks/useNow";
import { useAppStore } from "@/store/appStore";
import { DailyChart } from "./DailyChart";
import {
  completedLastDays,
  dailySeries,
  openByPriority,
  overdueCount,
  projectProgress,
  routineAdherence,
  streak,
} from "./stats";

const percent = (done: number, total: number) =>
  total === 0 ? 0 : Math.round((done / total) * 100);

export function StatsView({ today }: { today: string }) {
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const routines = useAppStore((s) => s.routines);
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const now = useNow();
  const pomodoroToday = useAppStore((s) => s.pomodoroHistory[today] ?? 0);
  const focusMinutes = useAppStore((s) => s.settings.pomodoroFocus);
  const health = useMemo(
    () => healthAdherence(habits, doses, today, now),
    [habits, doses, today, now],
  );

  const stats = useMemo(() => {
    const adherence = routineAdherence(tasks, routines, today);
    return {
      day: todayProgress(tasks, today),
      week: completedLastDays(tasks, today),
      streak: streak(tasks, today),
      overdue: overdueCount(tasks, today),
      series: dailySeries(tasks, today, 14),
      projects: projectProgress(tasks, projects, today),
      priorities: openByPriority(tasks, today),
      routines: adherence,
      routinesTotal: adherence.reduce(
        (acc, r) => ({ done: acc.done + r.done, total: acc.total + r.total }),
        { done: 0, total: 0 },
      ),
    };
  }, [tasks, projects, routines, today]);

  const maxPriority = Math.max(1, ...stats.priorities.map((p) => p.count));

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile
          label="Concluídas hoje"
          value={stats.day.done}
          note={`de ${stats.day.total} para hoje`}
        />
        <StatTile label="Últimos 7 dias" value={stats.week} note="tarefas concluídas" />
        <StatTile
          label="Sequência"
          value={stats.streak.current}
          unit={stats.streak.current === 1 ? "dia" : "dias"}
          note={`recorde: ${stats.streak.best} ${stats.streak.best === 1 ? "dia" : "dias"}`}
        />
        <StatTile
          label="Pomodoros hoje"
          value={pomodoroToday}
          note={`${pomodoroToday * focusMinutes} min de foco`}
        />
        <StatTile
          label="Atrasadas"
          value={stats.overdue}
          note={stats.overdue === 0 ? "tudo em dia" : "precisam de atenção"}
        />
      </div>

      <Card title="Concluídas por dia" subtitle="Últimos 14 dias">
        <DailyChart series={stats.series} today={today} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Rotinas"
          subtitle={
            stats.routinesTotal.total > 0
              ? `${percent(stats.routinesTotal.done, stats.routinesTotal.total)}% cumpridas nos últimos 7 dias`
              : "Últimos 7 dias"
          }
        >
          {stats.routines.length === 0 ? (
            <Empty>Sem histórico de rotinas ainda.</Empty>
          ) : (
            <MeterList
              rows={stats.routines.map((r) => ({
                key: r.routine.id,
                label: r.routine.title,
                done: r.done,
                total: r.total,
                value: `${r.done}/${r.total}`,
              }))}
            />
          )}
        </Card>

        <Card title="Saúde" subtitle="Horários cumpridos nos últimos 7 dias">
          {health.length === 0 ? (
            <Empty>Nenhum hábito de saúde ainda.</Empty>
          ) : (
            <MeterList
              rows={health.map((h) => ({
                key: h.habit.id,
                label: h.habit.name,
                done: h.done,
                total: h.expected,
                value: `${percent(h.done, h.expected)}%`,
              }))}
            />
          )}
        </Card>

        <Card title="Projetos" subtitle="Tarefas concluídas">
          {stats.projects.length === 0 ? (
            <Empty>Nenhum projeto com tarefas.</Empty>
          ) : (
            <MeterList
              rows={stats.projects.map((p) => ({
                key: p.project.id,
                label: p.project.name,
                swatch: p.project.color,
                done: p.done,
                total: p.total,
                value: `${percent(p.done, p.total)}%`,
              }))}
            />
          )}
        </Card>

        <Card title="Abertas por prioridade">
          <MeterList
            rows={stats.priorities.map((p) => ({
              key: p.priority,
              label: priorities[p.priority].label,
              swatch: priorities[p.priority].color ?? "var(--color-neutral-400)",
              done: p.count,
              total: maxPriority,
              value: String(p.count),
            }))}
          />
        </Card>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  unit,
  note,
}: {
  label: string;
  value: number;
  unit?: string;
  note: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">
        {value.toLocaleString("pt-BR")}
        {unit && <span className="ml-1 text-sm font-normal text-neutral-500">{unit}</span>}
      </p>
      <p className="mt-0.5 text-xs text-neutral-400">{note}</p>
    </div>
  );
}

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <header className="mb-4">
        <h3 className="text-sm font-medium">{title}</h3>
        {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-4 text-center text-xs text-neutral-400">{children}</p>
);

interface MeterRow {
  key: number;
  label: string;
  /** Cor que identifica a linha (projeto, prioridade). Sem ela, usa a cor de destaque. */
  swatch?: string;
  done: number;
  total: number;
  value: string;
}

/** Lista de medidores: nome à esquerda, barra, valor à direita (em cor de texto). */
function MeterList({ rows }: { rows: MeterRow[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            {row.swatch && (
              <span className="size-2 shrink-0 rounded-full" style={{ background: row.swatch }} />
            )}
            <span className="truncate">{row.label}</span>
          </span>
          <ProgressBar done={row.done} total={row.total} label={row.label} color={row.swatch} />
          <span className="text-right text-xs text-neutral-500 tabular-nums">{row.value}</span>
        </li>
      ))}
    </ul>
  );
}
