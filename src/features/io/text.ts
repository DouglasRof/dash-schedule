// Listas em texto/Markdown → tarefas.
//
//   # Casa                       ← título: vira projeto (se a opção estiver ligada)
//   - [ ] Pagar luz #contas !alta @10/12
//     - [x] Pegar boleto         ← item recuado: vira checklist da tarefa acima
//   - [x] Lavar louça            ← [x]: já concluída
//   Comprar pão                  ← linha simples também vira tarefa
import type { Priority } from "@/types";
import { draft, type ImportTask } from "./types";
import { normalize, parseDate } from "./values";

const PRIORITY_TOKENS: Record<string, Priority> = {
  "!alta": 3,
  "!3": 3,
  "!media": 2,
  "!2": 2,
  "!baixa": 1,
  "!1": 1,
};

/** Extrai #tags, !prioridade e @data (ou datas soltas) do texto da tarefa. */
export function parseTokens(text: string, today: string) {
  const tags: string[] = [];
  let priority: Priority = 0;
  let dueDate: string | null = null;

  const rest = text
    .split(/\s+/)
    .filter((word) => {
      if (/^#[\p{L}\p{N}_-]+$/u.test(word)) {
        tags.push(word.slice(1));
        return false;
      }
      const p = PRIORITY_TOKENS[normalize(word)];
      if (p !== undefined) {
        priority = p;
        return false;
      }
      // "@amanhã", "@10/12", ou uma data inequívoca solta (2026-12-10, 10/12/2026)
      const prefixed = word.startsWith("@");
      if (prefixed || /^\d{4}-\d{2}-\d{2}$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(word)) {
        const parsed = parseDate(prefixed ? word.slice(1) : word, today);
        if (parsed) {
          dueDate = parsed;
          return false;
        }
      }
      return true;
    })
    .join(" ")
    .trim();

  return { title: rest, tags, priority, dueDate };
}

const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const CHECKBOX = /^\[([ xX])\]\s*(.*)$/;

export function parseTextList(
  text: string,
  today: string,
  { headingsAsProjects = true } = {},
): ImportTask[] {
  const drafts: ImportTask[] = [];
  let project: string | null = null;

  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || /^\s*([-*_])\1{2,}\s*$/.test(raw)) continue; // vazia ou "---"

    const heading = raw.match(/^\s*#{1,6}\s+(.*)$/);
    if (heading) {
      if (headingsAsProjects) project = heading[1].trim() || null;
      continue;
    }

    const item = raw.match(LIST_ITEM);
    const indent = (item ? item[1] : raw.match(/^\s*/)![0]).replace(/\t/g, "  ").length;
    let body = (item ? item[2] : raw).trim();
    let done = false;
    const box = body.match(CHECKBOX);
    if (box) {
      done = box[1] !== " ";
      body = box[2].trim();
    }
    if (!body) continue;

    // Recuado sob uma tarefa: item do checklist dela
    const parent = drafts[drafts.length - 1];
    if (indent >= 2 && parent) {
      parent.checklist.push({ title: body, done });
      continue;
    }

    const { title, tags, priority, dueDate } = parseTokens(body, today);
    if (!title) continue;
    drafts.push(draft(title, { tags, priority, dueDate, project, completed: done }));
  }
  return drafts;
}
