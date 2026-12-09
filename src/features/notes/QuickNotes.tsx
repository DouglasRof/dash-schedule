import { useEffect, useRef, useState } from "react";
import { StickyNote } from "lucide-react";
import { MAX_NOTES_LENGTH, useAppStore } from "@/store/appStore";

/** Espera depois da última tecla para gravar. */
const SAVE_DELAY_MS = 500;

/**
 * Anotações rápidas (painel flutuante): cole ou escreva; grava sozinho.
 * Mudanças vindas da outra janela entram quando o campo não está em uso.
 */
export function QuickNotes() {
  const stored = useAppStore((s) => s.notes);
  const saveNotes = useAppStore((s) => s.saveNotes);
  const [text, setText] = useState(stored);
  const [editing, setEditing] = useState(false);
  /** Há texto digitado ainda não gravado */
  const [dirty, setDirty] = useState(false);
  /** Último texto digitado, para gravar ao recolher o painel */
  const latest = useRef<string | null>(null);

  // Gravação com atraso enquanto digita
  useEffect(() => {
    if (!dirty) return;
    const id = setTimeout(() => {
      latest.current = null;
      void saveNotes(text).then(() => setDirty(false));
    }, SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [text, dirty, saveNotes]);

  // Ao recolher o painel (desmontar), grava o que faltava
  useEffect(
    () => () => {
      if (latest.current !== null) void saveNotes(latest.current);
    },
    [saveNotes],
  );

  // Texto alterado na outra janela: aparece quando o campo não está em uso
  const shown = editing || dirty ? text : stored;

  return (
    <div className="border-t border-neutral-200 px-4 pt-2.5 pb-2 dark:border-neutral-800">
      <label
        htmlFor="quick-notes"
        className="mb-1.5 flex items-center gap-1.5 text-xs text-neutral-400"
      >
        <StickyNote className="size-3" />
        Anotações
      </label>
      <textarea
        id="quick-notes"
        value={shown}
        maxLength={MAX_NOTES_LENGTH}
        onFocus={() => {
          if (!dirty) setText(stored);
          setEditing(true);
        }}
        onBlur={() => setEditing(false)}
        onChange={(e) => {
          latest.current = e.target.value;
          setText(e.target.value);
          setDirty(true);
        }}
        onKeyDown={(e) => {
          // Dentro das anotações, Esc só sai do campo (não recolhe o painel)
          e.stopPropagation();
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        placeholder="Cole ou escreva algo rápido…"
        spellCheck={false}
        className="h-24 w-full resize-none rounded-md bg-neutral-100 px-2.5 py-2 text-sm leading-snug outline-none placeholder:text-neutral-400 focus:ring-1 focus:ring-accent dark:bg-neutral-800"
      />
    </div>
  );
}
