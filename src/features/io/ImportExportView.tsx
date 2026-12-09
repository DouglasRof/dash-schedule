import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Download, FileUp, ListChecks } from "lucide-react";
import { priorities } from "@/features/tasks/priority";
import { openTextFile, saveTextFile } from "@/services/desktop";
import { appStore, useAppStore } from "@/store/appStore";
import { formatDue } from "@/utils/date";
import { parseJsonImport, toBackup, toTasksCsv } from "./backup";
import { findDuplicates } from "./duplicates";
import {
  csvToDrafts,
  FIELDS,
  guessMapping,
  readCsv,
  type CsvImport,
  type Mapping,
} from "./mapping";
import { parseTextList } from "./text";
import type { ImportPayload, ImportResult, ImportTask } from "./types";

type Source =
  | { kind: "csv"; name: string; csv: CsvImport; mapping: Mapping }
  | { kind: "text"; name: string; text: string }
  | { kind: "json"; name: string; payload: ImportPayload };

const button =
  "flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2 text-sm hover:border-accent hover:text-accent dark:border-neutral-700";
const field =
  "rounded-md bg-neutral-100 px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-accent dark:bg-neutral-800";

function sourceFromFile(name: string, content: string): Source {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "json") return { kind: "json", name, payload: parseJsonImport(content) };
  if (ext === "csv" || ext === "tsv") {
    const csv = readCsv(content);
    if (csv.headers.length === 0) throw new Error("A planilha está vazia.");
    return { kind: "csv", name, csv, mapping: guessMapping(csv.headers) };
  }
  return { kind: "text", name, text: content };
}

export function ImportExportView({ today }: { today: string }) {
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const tags = useAppStore((s) => s.tags);
  const routines = useAppStore((s) => s.routines);
  const importData = useAppStore((s) => s.importData);
  const setView = useAppStore((s) => s.setView);
  const clearPendingImportText = useAppStore((s) => s.clearPendingImportText);

  // Texto colado (várias linhas) no campo de nova tarefa: já abre a prévia
  const [source, setSource] = useState<Source | null>(() => {
    const text = appStore.getState().pendingImportText;
    return text ? { kind: "text", name: "Texto colado", text } : null;
  });
  useEffect(() => clearPendingImportText(), [clearPendingImportText]);
  const [pasted, setPasted] = useState("");
  const [headingsAsProjects, setHeadingsAsProjects] = useState(true);
  const [defaultProject, setDefaultProject] = useState("");
  const [includeRoutines, setIncludeRoutines] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const { drafts, warnings } = useMemo((): {
    drafts: ImportTask[];
    warnings: Map<number, string>;
  } => {
    if (!source) return { drafts: [], warnings: new Map() };
    if (source.kind === "csv") {
      const r = csvToDrafts(source.csv, source.mapping, today);
      return { drafts: r.drafts, warnings: new Map(r.warnings.map((w) => [w.index, w.message])) };
    }
    if (source.kind === "json") return { drafts: source.payload.tasks, warnings: new Map() };
    return {
      drafts: parseTextList(source.text, today, { headingsAsProjects }),
      warnings: new Map(),
    };
  }, [source, today, headingsAsProjects]);

  const duplicates = useMemo(() => findDuplicates(drafts, tasks), [drafts, tasks]);
  // Seleção vale para um conjunto de itens; para um conjunto novo, começa com
  // todos marcados, menos os que já existem
  const [selection, setSelection] = useState<{ of: ImportTask[]; ids: Set<number> } | null>(null);
  const selected =
    selection?.of === drafts
      ? selection.ids
      : new Set(drafts.map((_, i) => i).filter((i) => !duplicates.has(i)));
  const setSelected = (ids: Set<number>) => setSelection({ of: drafts, ids });

  async function pickFile() {
    setError(null);
    setResult(null);
    try {
      const file = await openTextFile([
        { name: "Tarefas (CSV, JSON, Markdown, texto)", extensions: ["csv", "json", "md", "txt"] },
      ]);
      if (file) setSource(sourceFromFile(file.name, file.content));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function runImport() {
    if (!source) return;
    const chosen = drafts
      .filter((_, i) => selected.has(i))
      .map((d) => (d.project || !defaultProject ? d : { ...d, project: defaultProject }));
    const json = source.kind === "json" ? source.payload : null;
    const payload: ImportPayload = {
      projects: json?.projects ?? [],
      tags: json?.tags ?? [],
      tasks: chosen,
      routines: json && includeRoutines ? json.routines : [],
    };
    const outcome = await importData(payload);
    if (outcome) {
      setResult(outcome);
      setSource(null);
      setPasted("");
    }
  }

  async function exportAs(kind: "json" | "csv") {
    setSaved(null);
    const data = { tasks, projects, tags, routines };
    const stamp = today;
    const path =
      kind === "json"
        ? await saveTextFile(
            `task-app-backup-${stamp}.json`,
            JSON.stringify(toBackup(data), null, 2),
            { name: "Backup (JSON)", extensions: ["json"] },
          )
        : await saveTextFile(`tarefas-${stamp}.csv`, toTasksCsv(data), {
            name: "Planilha (CSV)",
            extensions: ["csv"],
          });
    if (path) setSaved(path);
  }

  const routineCount = source?.kind === "json" ? source.payload.routines.length : 0;
  const allSelected = drafts.length > 0 && selected.size === drafts.length;

  return (
    <div className="flex flex-col gap-8 pb-4">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Importar</h3>

        {result && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Check className="size-4 shrink-0" />
            <span className="flex-1">{describeResult(result)}</span>
            <button
              type="button"
              className="font-medium underline"
              onClick={() => setView({ kind: "all" })}
            >
              Ver tarefas
            </button>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {!source ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void pickFile()} className={button}>
                <FileUp className="size-4" />
                Escolher arquivo
              </button>
              <span className="text-xs text-neutral-400">
                CSV (Excel), JSON (backup), Markdown ou texto
              </span>
            </div>
            <textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              rows={6}
              aria-label="Colar lista de tarefas"
              placeholder={
                "Ou cole uma lista (uma tarefa por linha):\n\n- [ ] Pagar luz #contas !alta @10/12\n  - [ ] Pegar boleto\n- Comprar pão @amanhã"
              }
              className="rounded-lg bg-neutral-100 px-3 py-2 font-mono text-sm outline-none placeholder:text-neutral-400 focus:ring-1 focus:ring-accent dark:bg-neutral-800"
            />
            <div>
              <button
                type="button"
                disabled={!pasted.trim()}
                onClick={() => {
                  setResult(null);
                  setSource({ kind: "text", name: "Texto colado", text: pasted });
                }}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
              >
                Pré-visualizar
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
            <p className="text-sm">
              <span className="font-medium">{source.name}</span>
              <span className="text-neutral-500"> · {drafts.length} tarefa(s) encontrada(s)</span>
            </p>

            {source.kind === "csv" && (
              <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
                <legend className="mb-2 text-xs text-neutral-500">Colunas da planilha</legend>
                {FIELDS.map((f) => (
                  <label key={f.key} className="flex items-center gap-2 text-xs">
                    {f.label}
                    <select
                      className={field}
                      value={source.mapping[f.key]}
                      onChange={(e) =>
                        setSource({
                          ...source,
                          mapping: { ...source.mapping, [f.key]: Number(e.target.value) },
                        })
                      }
                    >
                      <option value={-1}>{f.key === "title" ? "(escolha)" : "(ignorar)"}</option>
                      {source.csv.headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h || `Coluna ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </fieldset>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              {source.kind === "text" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={headingsAsProjects}
                    onChange={(e) => setHeadingsAsProjects(e.target.checked)}
                  />
                  Usar títulos (# Título) como projetos
                </label>
              )}
              <label className="flex items-center gap-2">
                Tarefas sem projeto vão para
                <select
                  className={field}
                  value={defaultProject}
                  onChange={(e) => setDefaultProject(e.target.value)}
                >
                  <option value="">Sem projeto</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {routineCount > 0 && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeRoutines}
                    onChange={(e) => setIncludeRoutines(e.target.checked)}
                  />
                  Importar também {routineCount} rotina(s)
                </label>
              )}
            </div>

            {drafts.length > 0 && (
              <div className="max-h-80 overflow-auto rounded-md border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-neutral-50 text-xs text-neutral-500 dark:bg-neutral-900">
                    <tr>
                      <th className="w-8 px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label="Selecionar todas"
                          checked={allSelected}
                          onChange={() =>
                            setSelected(allSelected ? new Set() : new Set(drafts.map((_, i) => i)))
                          }
                        />
                      </th>
                      <th className="px-2 py-2 font-normal">Tarefa</th>
                      <th className="px-2 py-2 font-normal">Projeto</th>
                      <th className="px-2 py-2 font-normal">Vencimento</th>
                      <th className="px-2 py-2 font-normal">Prioridade</th>
                      <th className="px-2 py-2 font-normal">Tags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drafts.map((d, i) => (
                      <tr
                        key={i}
                        className={`border-t border-neutral-100 dark:border-neutral-800 ${selected.has(i) ? "" : "opacity-50"}`}
                      >
                        <td className="px-3 py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Importar "${d.title}"`}
                            checked={selected.has(i)}
                            onChange={() => {
                              const next = new Set(selected);
                              if (next.has(i)) next.delete(i);
                              else next.add(i);
                              setSelected(next);
                            }}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <span className={d.completed ? "text-neutral-400 line-through" : ""}>
                            {d.title}
                          </span>
                          <span className="ml-2 inline-flex flex-wrap gap-2 text-xs text-neutral-500">
                            {d.checklist.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <ListChecks className="size-3" />
                                {d.checklist.length}
                              </span>
                            )}
                            {duplicates.has(i) && (
                              <span className="text-amber-600 dark:text-amber-500">já existe</span>
                            )}
                            {warnings.has(i) && (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-500">
                                <AlertTriangle className="size-3" />
                                {warnings.get(i)}
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-neutral-500">
                          {d.project ?? (defaultProject || "—")}
                        </td>
                        <td className="px-2 py-1.5 text-neutral-500">
                          {d.dueDate ? formatDue(d.dueDate, today).label : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-neutral-500">
                          {d.priority > 0 ? priorities[d.priority].label : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-xs text-neutral-500">
                          {d.tags.map((t) => `#${t}`).join(" ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSource(null)}
                className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={selected.size === 0 && !(includeRoutines && routineCount > 0)}
                onClick={() => void runImport()}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
              >
                Importar {selected.size} tarefa(s)
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Exportar</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void exportAs("json")}
            className={`${button} flex-col items-start`}
          >
            <span className="flex items-center gap-2 font-medium">
              <Download className="size-4" />
              Backup completo (JSON)
            </span>
            <span className="text-xs text-neutral-500">
              Tarefas, projetos, tags e rotinas. Dá para importar de volta.
            </span>
          </button>
          <button
            type="button"
            onClick={() => void exportAs("csv")}
            className={`${button} flex-col items-start`}
          >
            <span className="flex items-center gap-2 font-medium">
              <Download className="size-4" />
              Planilha de tarefas (CSV)
            </span>
            <span className="text-xs text-neutral-500">
              Abre no Excel. Também dá para importar de volta.
            </span>
          </button>
        </div>
        {saved && (
          <p role="status" className="text-xs text-neutral-500">
            Salvo em <span className="font-mono">{saved}</span>
          </p>
        )}
      </section>
    </div>
  );
}

function describeResult(r: ImportResult): string {
  const parts = [r.tasks === 1 ? "1 tarefa importada" : `${r.tasks} tarefas importadas`];
  if (r.routines) parts.push(r.routines === 1 ? "1 rotina" : `${r.routines} rotinas`);
  if (r.projects)
    parts.push(r.projects === 1 ? "1 projeto criado" : `${r.projects} projetos criados`);
  if (r.tags) parts.push(r.tags === 1 ? "1 tag criada" : `${r.tags} tags criadas`);
  return parts.join(", ") + ".";
}
