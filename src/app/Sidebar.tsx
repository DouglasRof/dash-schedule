import { useState } from "react";
import {
  ArrowDownUp,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  HeartPulse,
  Hash,
  Inbox,
  PictureInPicture2,
  Repeat,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { PomodoroWidget } from "@/features/pomodoro/PomodoroWidget";
import { ProjectNav } from "@/features/projects/ProjectNav";
import { countOpen, type View } from "@/features/tasks/selectors";
import { isDesktop, toggleFloatingWindow } from "@/services/desktop";
import { useAppStore } from "@/store/appStore";
import { pendingHealthCount } from "@/features/health/schedule";
import { useNow } from "@/hooks/useNow";
import { NavItem } from "./NavItem";

const views: { view: View; label: string; icon: typeof Sun }[] = [
  { view: { kind: "today" }, label: "Hoje", icon: Sun },
  { view: { kind: "upcoming" }, label: "Próximas", icon: CalendarDays },
  { view: { kind: "all" }, label: "Todas", icon: Inbox },
  { view: { kind: "completed" }, label: "Concluídas", icon: CheckCircle2 },
];

export function Sidebar({ today }: { today: string }) {
  const tasks = useAppStore((s) => s.tasks);
  const current = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const now = useNow();
  const healthDue = pendingHealthCount(habits, doses, today, now);

  return (
    <nav
      aria-label="Navegação"
      className="flex w-56 shrink-0 flex-col gap-5 overflow-y-auto bg-neutral-50 px-2 py-4 dark:bg-neutral-950"
    >
      <h1 className="flex items-center gap-2 px-2 text-sm font-semibold tracking-tight">
        Tascker
        {import.meta.env.DEV && (
          <span
            title="Versão de desenvolvimento: dados separados do app instalado"
            className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-orange-600 dark:text-orange-400"
          >
            DEV
          </span>
        )}
      </h1>

      <ul className="flex flex-col gap-0.5">
        {views.map(({ view, label, icon: Icon }) => (
          <NavItem
            key={view.kind}
            label={label}
            icon={<Icon className="size-4" />}
            active={current.kind === view.kind}
            count={view.kind === "completed" ? undefined : countOpen(tasks, view, today)}
            onClick={() => setView(view)}
          />
        ))}
      </ul>

      <ul className="flex flex-col gap-0.5">
        <NavItem
          label="Saúde"
          icon={<HeartPulse className="size-4" />}
          active={current.kind === "health"}
          count={healthDue}
          onClick={() => setView({ kind: "health" })}
        />
        <NavItem
          label="Rotinas"
          icon={<Repeat className="size-4" />}
          active={current.kind === "routines"}
          onClick={() => setView({ kind: "routines" })}
        />
        <NavItem
          label="Estatísticas"
          icon={<BarChart3 className="size-4" />}
          active={current.kind === "stats"}
          onClick={() => setView({ kind: "stats" })}
        />
        <NavItem
          label="Importar e exportar"
          icon={<ArrowDownUp className="size-4" />}
          active={current.kind === "io"}
          onClick={() => setView({ kind: "io" })}
        />
      </ul>

      <ProjectNav today={today} />
      <TagNav />

      <div className="mt-auto flex flex-col gap-0.5">
        <div className="mb-2">
          <PomodoroWidget />
        </div>
        <button
          type="button"
          onClick={() => setView({ kind: "settings" })}
          aria-current={current.kind === "settings" ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-neutral-200/40 dark:hover:bg-neutral-800/50 ${
            current.kind === "settings"
              ? "bg-neutral-200/70 font-medium dark:bg-neutral-800"
              : "text-neutral-500"
          }`}
        >
          <Settings className="size-4" />
          Configurações
        </button>
        {isDesktop() && (
          <button
            type="button"
            onClick={() => void toggleFloatingWindow()}
            title="Esconde a janela e deixa uma ilha pequena na borda da tela"
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-neutral-500 hover:bg-neutral-200/40 dark:hover:bg-neutral-800/50"
          >
            <PictureInPicture2 className="size-4" />
            Modo flutuante
          </button>
        )}
      </div>
    </nav>
  );
}

function TagNav() {
  const tags = useAppStore((s) => s.tags);
  const tagId = useAppStore((s) => s.filters.tagId);
  const setFilters = useAppStore((s) => s.setFilters);
  const deleteTag = useAppStore((s) => s.deleteTag);
  const [confirming, setConfirming] = useState<number | null>(null);

  if (tags.length === 0) return null;

  return (
    <section>
      <div className="mb-1 px-2 text-xs font-medium text-neutral-400">Tags</div>
      <ul className="flex flex-col gap-0.5">
        {tags.map((tag) =>
          confirming === tag.id ? (
            <li
              key={tag.id}
              className="flex items-center justify-between rounded-md bg-red-50 px-2 py-1.5 text-xs dark:bg-red-950/40"
            >
              <span className="truncate">Excluir #{tag.name}?</span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className="font-medium text-red-500"
                  onClick={() => void deleteTag(tag.id)}
                >
                  Sim
                </button>
                <button type="button" onClick={() => setConfirming(null)}>
                  Não
                </button>
              </span>
            </li>
          ) : (
            <NavItem
              key={tag.id}
              label={tag.name}
              icon={<Hash className="size-3.5" style={{ color: tag.color }} />}
              active={tagId === tag.id}
              onClick={() => setFilters({ tagId: tagId === tag.id ? null : tag.id })}
              actions={
                <button
                  type="button"
                  aria-label={`Excluir tag ${tag.name}`}
                  onClick={() => setConfirming(tag.id)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              }
            />
          ),
        )}
      </ul>
    </section>
  );
}
