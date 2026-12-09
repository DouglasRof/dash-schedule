import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import {
  checkForUpdate,
  installUpdate,
  shouldAutoCheck,
  type UpdateCheck,
} from "@/services/updates";

type Available = Extract<UpdateCheck, { status: "available" }>;

/** Aviso de versão nova (verifica uma vez por dia ao abrir o app). */
export function UpdateBanner({ today }: { today: string }) {
  const [update, setUpdate] = useState<Available | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!shouldAutoCheck(today)) return;
    void checkForUpdate().then((r) => r.status === "available" && setUpdate(r));
  }, [today]);

  if (!update) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-3 border-b border-accent/20 bg-accent/10 px-6 py-2 text-sm"
    >
      <Download className="size-4 text-accent" />
      <span className="flex-1">
        Versão <strong>{update.version}</strong> disponível.
      </span>
      <button
        type="button"
        disabled={installing}
        onClick={() => {
          setInstalling(true);
          void installUpdate(update.update).catch(() => setInstalling(false));
        }}
        className="rounded-md bg-accent px-3 py-1 text-xs font-medium text-white disabled:opacity-60"
      >
        {installing ? "Instalando…" : "Instalar e reiniciar"}
      </button>
      <button
        type="button"
        onClick={() => setUpdate(null)}
        aria-label="Depois"
        className="text-neutral-500"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
