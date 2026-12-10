// Interpretação de valores vindos de planilhas e listas de texto.
import type { Priority } from "@/types";
import { addDays } from "@/utils/date";

/** Minúsculas e sem acentos, para comparar nomes e cabeçalhos. */
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

const PRIORITY_WORDS: Record<string, Priority> = {
  alta: 3,
  high: 3,
  urgente: 3,
  "3": 3,
  media: 2,
  medium: 2,
  normal: 2,
  "2": 2,
  baixa: 1,
  low: 1,
  "1": 1,
};

export function parsePriority(value: string): Priority {
  return PRIORITY_WORDS[normalize(value)] ?? 0;
}

const TRUE_WORDS = new Set([
  "sim",
  "s",
  "yes",
  "y",
  "true",
  "1",
  "x",
  "concluida",
  "feito",
  "feita",
  "done",
  "ok",
]);

export const parseBool = (value: string) => TRUE_WORDS.has(normalize(value));

function validDate(y: number, m: number, d: number): string | null {
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Data em `YYYY-MM-DD`. Aceita AAAA-MM-DD, DD/MM/AAAA, DD/MM/AA, DD-MM-AAAA,
 * DD/MM (ano atual), "hoje" e "amanhã". `undefined` = vazio; `null` = inválida.
 */
export function parseDate(value: string, today: string): string | null | undefined {
  const text = normalize(value);
  if (!text) return undefined;
  if (text === "hoje" || text === "today") return today;
  if (text === "amanha" || text === "tomorrow") return addDays(today, 1);

  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t ].*)?$/);
  if (m) return validDate(+m[1], +m[2], +m[3]);

  m = text.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/);
  if (m) {
    const year = m[3] === undefined ? +today.slice(0, 4) : m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return validDate(year, +m[2], +m[1]);
  }
  return null;
}

/** "a; b, #c" → ["a", "b", "c"] */
export const parseList = (value: string) =>
  value
    .split(/[;,|]/)
    .map((t) => t.trim().replace(/^#/, "").trim())
    .filter(Boolean);
