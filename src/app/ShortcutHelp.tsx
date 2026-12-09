import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { SHORTCUTS } from "@/features/settings/shortcuts";

/** Janela com os atalhos de teclado (abre com `?`). */
export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/30"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Atalhos de teclado"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl outline-none dark:bg-neutral-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Atalhos de teclado</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="text-neutral-400 hover:text-neutral-700"
          >
            <X className="size-4" />
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="contents">
              <dt>
                <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-xs dark:border-neutral-700 dark:bg-neutral-800">
                  {s.keys}
                </kbd>
              </dt>
              <dd className="text-neutral-600 dark:text-neutral-300">{s.action}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
