import { useEffect } from "react";
import { X } from "lucide-react";
import { useAppStore } from "@/store/appStore";

export function ErrorToast() {
  const error = useAppStore((s) => s.error);
  const clearError = useAppStore((s) => s.clearError);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(clearError, 5000);
    return () => clearTimeout(id);
  }, [error, clearError]);

  if (!error) return null;
  return (
    <div
      role="alert"
      className="fixed bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
    >
      {error}
      <button type="button" onClick={clearError} aria-label="Fechar aviso">
        <X className="size-4" />
      </button>
    </div>
  );
}
