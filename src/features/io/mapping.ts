// Planilha → tarefas: qual coluna é qual campo.
import { parseCsv } from "./csv";
import { draft, type ImportChecklistItem, type ImportTask } from "./types";
import { normalize, parseBool, parseDate, parseList, parsePriority } from "./values";

export const FIELDS = [
  {
    key: "title",
    label: "Título",
    aliases: ["titulo", "title", "tarefa", "task", "nome", "name", "assunto", "content"],
  },
  {
    key: "description",
    label: "Descrição",
    aliases: ["descricao", "description", "notas", "notes", "detalhes", "obs", "observacoes"],
  },
  { key: "priority", label: "Prioridade", aliases: ["prioridade", "priority"] },
  {
    key: "dueDate",
    label: "Vencimento",
    aliases: ["vencimento", "due", "due date", "data", "date", "prazo", "entrega"],
  },
  {
    key: "project",
    label: "Projeto",
    aliases: ["projeto", "project", "lista", "list", "categoria", "category"],
  },
  { key: "tags", label: "Tags", aliases: ["tags", "tag", "etiquetas", "labels", "marcadores"] },
  {
    key: "completed",
    label: "Concluída",
    aliases: ["concluida", "completed", "done", "status", "feito"],
  },
  {
    key: "checklist",
    label: "Checklist",
    aliases: ["checklist", "subtarefas", "subtasks", "itens"],
  },
] as const;

export type FieldKey = (typeof FIELDS)[number]["key"];

/** Para cada campo, o índice da coluna (ou -1 para ignorar). */
export type Mapping = Record<FieldKey, number>;

export function guessMapping(headers: string[]): Mapping {
  const normalized = headers.map(normalize);
  const mapping = {} as Mapping;
  for (const field of FIELDS) {
    mapping[field.key] = normalized.findIndex((h) =>
      (field.aliases as readonly string[]).includes(h),
    );
  }
  // Sem cabeçalho reconhecido para o título: usa a primeira coluna
  if (mapping.title === -1 && headers.length > 0) mapping.title = 0;
  return mapping;
}

/** "[x] a | [ ] b" (formato do nosso CSV) ou "a; b" */
function parseChecklist(value: string): ImportChecklistItem[] {
  const parts = value.includes("|") ? value.split("|") : value.split(";");
  return parts
    .map((part) => {
      const m = part.trim().match(/^\[([ xX])\]\s*(.*)$/);
      return m ? { title: m[2].trim(), done: m[1] !== " " } : { title: part.trim(), done: false };
    })
    .filter((i) => i.title);
}

export interface CsvImport {
  headers: string[];
  rows: string[][];
}

export function readCsv(text: string): CsvImport {
  const [headers = [], ...rows] = parseCsv(text);
  return { headers, rows };
}

export interface DraftWarning {
  index: number;
  message: string;
}

export function csvToDrafts(
  { rows }: CsvImport,
  mapping: Mapping,
  today: string,
): { drafts: ImportTask[]; warnings: DraftWarning[] } {
  const drafts: ImportTask[] = [];
  const warnings: DraftWarning[] = [];
  const cell = (row: string[], key: FieldKey) =>
    mapping[key] >= 0 ? (row[mapping[key]] ?? "").trim() : "";

  for (const row of rows) {
    const title = cell(row, "title");
    if (!title) continue;
    const index = drafts.length;
    const dateText = cell(row, "dueDate");
    const dueDate = parseDate(dateText, today);
    if (dueDate === null) warnings.push({ index, message: `data "${dateText}" ignorada` });
    const completedText = cell(row, "completed");
    drafts.push(
      draft(title, {
        description: cell(row, "description"),
        priority: parsePriority(cell(row, "priority")),
        dueDate: dueDate ?? null,
        project: cell(row, "project") || null,
        tags: parseList(cell(row, "tags")),
        // "Status" pode ter texto livre: só conta como concluída se for claro
        completed: completedText !== "" && parseBool(completedText),
        checklist: parseChecklist(cell(row, "checklist")),
      }),
    );
  }
  return { drafts, warnings };
}
