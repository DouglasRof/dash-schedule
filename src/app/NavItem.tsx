import type { ReactNode } from "react";

interface NavItemProps {
  icon: ReactNode;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
  /** Botões que aparecem ao passar o mouse (no lugar do contador). */
  actions?: ReactNode;
}

export function NavItem({ icon, label, count, active, onClick, actions }: NavItemProps) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
          active
            ? "bg-neutral-200/70 font-medium dark:bg-neutral-800"
            : "text-neutral-600 hover:bg-neutral-200/40 dark:text-neutral-400 dark:hover:bg-neutral-800/50"
        }`}
      >
        <span className="flex size-4 items-center justify-center text-neutral-500">{icon}</span>
        <span className="flex-1 truncate">{label}</span>
        {count !== undefined && count > 0 && (
          <span className={`text-xs text-neutral-400 ${actions ? "group-hover:invisible" : ""}`}>
            {count}
          </span>
        )}
      </button>
      {actions && (
        <span className="absolute top-1/2 right-2 hidden -translate-y-1/2 items-center gap-1.5 text-neutral-400 group-hover:flex [&>button:hover]:text-neutral-700 dark:[&>button:hover]:text-neutral-200">
          {actions}
        </span>
      )}
    </li>
  );
}
