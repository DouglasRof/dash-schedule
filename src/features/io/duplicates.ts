import type { Task } from "@/types";
import type { ImportTask } from "./types";
import { normalize } from "./values";

/**
 * Índices dos itens que já existem: mesmo título e mesma data de vencimento,
 * ou mesmo título quando o item não tem data. Também os repetidos no próprio arquivo.
 */
export function findDuplicates(drafts: ImportTask[], existing: Task[]): Set<number> {
  const titles = new Set(existing.map((t) => normalize(t.title)));
  const keys = new Set(existing.map((t) => `${normalize(t.title)}|${t.dueDate ?? ""}`));
  const seen = new Set<string>();
  const duplicates = new Set<number>();
  drafts.forEach((d, i) => {
    const title = normalize(d.title);
    const key = `${title}|${d.dueDate ?? ""}`;
    const exists = d.dueDate === null ? titles.has(title) : keys.has(key);
    if (exists || seen.has(key)) duplicates.add(i);
    seen.add(key);
  });
  return duplicates;
}
