import { useState } from "react";
import { Check } from "lucide-react";

interface CheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  /** Cor da borda quando desmarcado (ex.: cor da prioridade). */
  color?: string;
  size?: "sm" | "md";
}

export function Checkbox({ checked, onChange, label, color, size = "md" }: CheckboxProps) {
  const box = size === "sm" ? "size-4 rounded" : "size-[18px] rounded-full";
  // Só anima quando o usuário marca (não ao carregar a lista)
  const [justChecked, setJustChecked] = useState(false);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        setJustChecked(!checked);
        onChange();
      }}
      onAnimationEnd={() => setJustChecked(false)}
      style={!checked && color ? { borderColor: color } : undefined}
      className={`${box} flex shrink-0 items-center justify-center border-[1.5px] transition-colors ${
        justChecked && checked ? "animate-pop" : ""
      } ${
        checked
          ? "border-accent bg-accent text-white"
          : "border-neutral-300 hover:border-accent dark:border-neutral-600"
      }`}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </button>
  );
}
