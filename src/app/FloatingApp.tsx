import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListChecks, Maximize2, Plus, X } from "lucide-react";
import { Checkbox } from "@/components/Checkbox";
import { priorityColor } from "@/features/tasks/priority";
import {
  emptyFilters,
  isDone,
  isOverdue,
  selectTasks,
  todayProgress,
} from "@/features/tasks/selectors";
import { HealthTasks } from "@/features/health/HealthTasks";
import { QuickNotes } from "@/features/notes/QuickNotes";
import { PomodoroChip } from "@/features/pomodoro/PomodoroChip";
import { activeSlots, pendingHealthCount } from "@/features/health/schedule";
import { useNow } from "@/hooks/useNow";
import { useTheme } from "@/hooks/useTheme";
import { useToday } from "@/hooks/useToday";
import {
  moveIsland,
  onFloatingCollapse,
  onFloatingExpanded,
  setFloatingExpanded,
  showMainWindow,
} from "@/services/desktop";
import { useAppStore } from "@/store/appStore";

const TODAY = { kind: "today" } as const;

/** Duração da transformação ilha ⇄ painel (ms). */
export const MORPH_MS = 280;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

type Mode = "island" | "panel" | "closing";

/**
 * Modo flutuante: uma ilha preta colada na borda direita da tela que, ao ser
 * clicada, cresce até virar o painel com as tarefas de hoje. Clicar fora, Esc
 * ou X encolhe de volta para a ilha.
 *
 * A janela é transparente e muda de tamanho; a ilha fica sempre no mesmo ponto
 * da tela (direita, centro vertical), então a troca de tamanho não aparece e só
 * se vê a ilha se transformando.
 */
export default function FloatingApp() {
  const load = useAppStore((s) => s.load);
  const loaded = useAppStore((s) => s.loaded);
  const materializeRoutines = useAppStore((s) => s.materializeRoutines);
  const theme = useAppStore((s) => s.settings.theme);
  const today = useToday();
  const [mode, setMode] = useState<Mode>("island");
  useTheme(theme);

  useEffect(() => {
    void load();
  }, [load]);

  // A janela principal pode estar escondida: a flutuante também cria as tarefas das rotinas
  useEffect(() => {
    if (loaded) void materializeRoutines(today);
  }, [loaded, today, materializeRoutines]);

  // O Rust avisa depois de redimensionar a janela
  useEffect(
    () =>
      onFloatingExpanded((expanded) => {
        // Um quadro na forma de ilha no tamanho novo, para a transição partir dela
        if (expanded) requestAnimationFrame(() => setMode("panel"));
        else setMode("island");
      }),
    [],
  );

  const collapse = useCallback(() => setMode((m) => (m === "panel" ? "closing" : m)), []);
  useEffect(() => onFloatingCollapse(collapse), [collapse]);

  // Encolheu até a forma de ilha: agora a janela pode diminuir
  useEffect(() => {
    if (mode !== "closing") return;
    const id = setTimeout(() => void setFloatingExpanded(false), MORPH_MS);
    return () => clearTimeout(id);
  }, [mode]);

  useEffect(() => {
    if (mode !== "panel") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && collapse();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, collapse]);

  const open = mode === "panel";
  const shellRef = useSlideInFromEdge();
  const islandOpacity = useAppStore((s) => s.settings.islandOpacity);

  return (
    <div className="relative h-screen w-screen">
      <div
        ref={shellRef}
        style={{
          width: open ? "calc(100vw - 12px)" : undefined,
          height: open ? "calc(100vh - 20px)" : undefined,
          transitionTimingFunction: EASE,
          transitionDuration: `${MORPH_MS}ms`,
          // A opacidade escolhida vale só para a ilha; o painel aberto fica sólido
          opacity: open || mode === "closing" ? 1 : islandOpacity,
        }}
        className={`absolute top-1/2 right-0 -translate-y-1/2 overflow-hidden rounded-l-2xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition-[width,height,background-color,opacity] ${
          open
            ? "bg-white ring-1 ring-black/10 dark:bg-neutral-900 dark:ring-white/10"
            : "h-14 w-10 bg-black ring-1 ring-white/15 hover:w-[46px]"
        }`}
      >
        <Island hidden={open} onOpen={() => void setFloatingExpanded(true)} />
        {mode !== "island" && <Panel visible={open} onCollapse={collapse} />}
      </div>
    </div>
  );
}

/** A ilha entra deslizando da borda quando o modo flutuante é ativado. */
function useSlideInFromEdge() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const play = () => {
      if (document.visibilityState !== "visible") return;
      ref.current?.animate([{ translate: "100% 0" }, { translate: "0 0" }], {
        duration: 320,
        easing: EASE,
      });
    };
    play();
    document.addEventListener("visibilitychange", play);
    return () => document.removeEventListener("visibilitychange", play);
  }, []);
  return ref;
}

/** Distância mínima (px) para um toque na ilha virar arrasto em vez de clique. */
const DRAG_THRESHOLD = 4;

function Island({ hidden, onOpen }: { hidden: boolean; onOpen: () => void }) {
  const today = useToday();
  const now = useNow();
  const tasks = useAppStore((s) => s.tasks);
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const { done, total } = todayProgress(tasks, today);
  const healthDue = pendingHealthCount(habits, doses, today, now);
  const remaining = total - done + healthDue;

  // Arrastar para cima/baixo move a ilha na borda; soltar sem mover abre o painel
  const drag = useRef<{ startY: number; dragging: boolean; frame: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.screenY, dragging: false, frame: 0 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.dragging && Math.abs(e.screenY - d.startY) < DRAG_THRESHOLD) return;
    d.dragging = true;
    const y = e.screenY;
    cancelAnimationFrame(d.frame);
    d.frame = requestAnimationFrame(() => void moveIsland(y, false));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.dragging) {
      cancelAnimationFrame(d.frame);
      void moveIsland(e.screenY, true);
    } else onOpen();
  };

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      // Teclado (Enter/Espaço): clique sem ponteiro
      onClick={(e) => e.detail === 0 && onOpen()}
      tabIndex={hidden ? -1 : 0}
      aria-hidden={hidden}
      title={
        remaining > 0
          ? `${remaining} pendente(s) agora · arraste para mover`
          : "Tudo feito · arraste para mover"
      }
      aria-label="Abrir tarefas de hoje"
      className={`absolute top-1/2 right-0 flex h-14 w-10 -translate-y-1/2 cursor-pointer touch-none items-center justify-center text-white transition-opacity duration-150 ${
        hidden ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <ListChecks className="size-5" />
      {remaining > 0 && (
        <span className="absolute top-1 left-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-semibold">
          {remaining > 9 ? "9+" : remaining}
        </span>
      )}
    </button>
  );
}

function Panel({ visible, onCollapse }: { visible: boolean; onCollapse: () => void }) {
  const today = useToday();
  const now = useNow();
  const tasks = useAppStore((s) => s.tasks);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const createTask = useAppStore((s) => s.createTask);
  const [title, setTitle] = useState("");

  const items = useMemo(() => selectTasks(tasks, TODAY, emptyFilters, today), [tasks, today]);
  const habits = useAppStore((s) => s.habits);
  const doses = useAppStore((s) => s.doses);
  const hasHealth = activeSlots(habits, doses, today, now).length > 0;
  const { done, total } = todayProgress(tasks, today);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const iconButton =
    "rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200";

  return (
    // Largura fixa: o conteúdo não se reorganiza enquanto a forma cresce/encolhe
    <div
      className={`absolute top-0 right-0 flex h-full w-[348px] flex-col transition-opacity ${
        visible ? "opacity-100 delay-150 duration-200" : "opacity-0 duration-100"
      }`}
    >
      <header className="flex items-center gap-1 px-4 pt-4 pb-2">
        <h1 className="flex-1 text-sm font-semibold">
          Hoje
          <span className="ml-2 font-normal text-neutral-400">
            {done}/{total}
          </span>
        </h1>
        <PomodoroChip showWhenIdle />
        <button
          type="button"
          onClick={() => void showMainWindow()}
          title="Voltar para a janela normal"
          aria-label="Abrir janela principal"
          className={iconButton}
        >
          <Maximize2 className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onCollapse}
          title="Recolher para a ilha (Esc)"
          aria-label="Recolher painel"
          className={iconButton}
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="px-4 pb-3">
        <div
          role="progressbar"
          aria-label="Progresso do dia"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700"
        >
          <div
            className="h-full rounded-full bg-accent transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5">
        <HealthTasks today={today} now={now} compact />
        <ul aria-label="Tarefas de hoje">
          {items.length === 0 && !hasHealth && (
            <li className="py-10 text-center text-xs text-neutral-400">Nada para hoje 🎉</li>
          )}
          {items.map((task) => (
            <li key={task.id} className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5">
              <Checkbox
                checked={isDone(task)}
                onChange={() => void toggleTask(task.id)}
                label={isDone(task) ? `Reabrir "${task.title}"` : `Concluir "${task.title}"`}
                color={priorityColor(task.priority)}
              />
              <span
                className={`truncate text-sm transition-colors ${
                  isDone(task)
                    ? "text-neutral-400 line-through"
                    : isOverdue(task, today)
                      ? "text-red-500"
                      : ""
                }`}
              >
                {task.title}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <QuickNotes />

      <form
        className="flex items-center gap-2 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          if (await createTask({ title, dueDate: today })) setTitle("");
        }}
      >
        <Plus className="size-3.5 text-neutral-400" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Adicionar para hoje"
          aria-label="Nova tarefa"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
      </form>
    </div>
  );
}
