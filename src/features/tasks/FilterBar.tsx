import { Search, X } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import type { Priority } from "@/types";
import { priorities } from "./priority";

export function FilterBar() {
  const filters = useAppStore((s) => s.filters);
  const setFilters = useAppStore((s) => s.setFilters);
  const tags = useAppStore((s) => s.tags);
  const activeTag = tags.find((t) => t.id === filters.tagId);

  return (
    <div className="flex items-center gap-2">
      <label className="flex flex-1 items-center gap-2 rounded-md bg-neutral-100 px-2.5 py-1.5 dark:bg-neutral-800">
        <Search className="size-3.5 text-neutral-400" />
        <input
          type="search"
          value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })}
          placeholder="Buscar"
          aria-label="Buscar tarefas"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
      </label>

      {activeTag && (
        <button
          type="button"
          onClick={() => setFilters({ tagId: null })}
          className="flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-1.5 text-xs dark:bg-neutral-800"
          style={{ color: activeTag.color }}
          aria-label={`Remover filtro da tag ${activeTag.name}`}
        >
          #{activeTag.name}
          <X className="size-3" />
        </button>
      )}

      <select
        value={filters.priority ?? ""}
        onChange={(e) =>
          setFilters({
            priority: e.target.value === "" ? null : (Number(e.target.value) as Priority),
          })
        }
        aria-label="Filtrar por prioridade"
        className="rounded-md bg-neutral-100 px-2 py-1.5 text-sm text-neutral-600 outline-none dark:bg-neutral-800 dark:text-neutral-300"
      >
        <option value="">Prioridade</option>
        {priorities
          .filter((p) => p.value > 0)
          .map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
      </select>
    </div>
  );
}
