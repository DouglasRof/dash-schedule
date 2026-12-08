import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { NavItem } from "@/app/NavItem";
import { useAppStore } from "@/store/appStore";
import type { Project } from "@/types";
import { countOpen } from "@/features/tasks/selectors";
import { nextColor } from "./colors";

export function ProjectNav({ today }: { today: string }) {
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const createProject = useAppStore((s) => s.createProject);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  return (
    <section>
      <div className="mb-1 flex items-center justify-between px-2 text-xs font-medium text-neutral-400">
        <span>Projetos</span>
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label="Novo projeto"
          className="hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      <ul className="flex flex-col gap-0.5">
        {projects
          .filter((p) => !p.archived)
          .map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              count={countOpen(tasks, { kind: "project", projectId: project.id }, today)}
              active={view.kind === "project" && view.projectId === project.id}
              onSelect={() => setView({ kind: "project", projectId: project.id })}
            />
          ))}
      </ul>

      {adding && (
        <form
          className="px-2 py-1"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return setAdding(false);
            const project = await createProject({ name, color: nextColor(projects.length) });
            if (project) {
              setName("");
              setAdding(false);
              setView({ kind: "project", projectId: project.id });
            }
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => !name.trim() && setAdding(false)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="Nome do projeto"
            aria-label="Nome do projeto"
            className="w-full rounded-md bg-white px-2 py-1 text-sm outline-none ring-1 ring-accent dark:bg-neutral-800"
          />
        </form>
      )}
    </section>
  );
}

interface ProjectRowProps {
  project: Project;
  count: number;
  active: boolean;
  onSelect: () => void;
}

function ProjectRow({ project, count, active, onSelect }: ProjectRowProps) {
  const updateProject = useAppStore((s) => s.updateProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const [mode, setMode] = useState<"view" | "rename" | "confirm">("view");
  const [name, setName] = useState(project.name);

  if (mode === "rename") {
    return (
      <li className="px-2 py-1">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && name.trim() !== project.name) {
              void updateProject(project.id, { name, color: project.color });
            }
            setMode("view");
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={(e) => e.currentTarget.form?.requestSubmit()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setName(project.name);
                setMode("view");
              }
            }}
            aria-label="Renomear projeto"
            className="w-full rounded-md bg-white px-2 py-1 text-sm outline-none ring-1 ring-accent dark:bg-neutral-800"
          />
        </form>
      </li>
    );
  }

  if (mode === "confirm") {
    return (
      <li className="flex items-center justify-between rounded-md bg-red-50 px-2 py-1.5 text-xs dark:bg-red-950/40">
        <span className="truncate">Excluir "{project.name}"?</span>
        <span className="flex gap-2">
          <button
            type="button"
            className="font-medium text-red-500"
            onClick={() => void deleteProject(project.id)}
          >
            Sim
          </button>
          <button type="button" onClick={() => setMode("view")}>
            Não
          </button>
        </span>
      </li>
    );
  }

  return (
    <NavItem
      active={active}
      onClick={onSelect}
      icon={<span className="size-2.5 rounded-full" style={{ background: project.color }} />}
      label={project.name}
      count={count}
      actions={
        <>
          <button
            type="button"
            aria-label={`Renomear ${project.name}`}
            onClick={() => setMode("rename")}
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Excluir ${project.name}`}
            onClick={() => setMode("confirm")}
          >
            <Trash2 className="size-3.5" />
          </button>
        </>
      }
    />
  );
}
