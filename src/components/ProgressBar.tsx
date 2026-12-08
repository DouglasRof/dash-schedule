interface ProgressBarProps {
  done: number;
  total: number;
  label: string;
  /** Cor do preenchimento (padrão: cor de destaque). O trilho é um tom claro da mesma cor. */
  color?: string;
  className?: string;
}

/** Barra fina de progresso (medidor). */
export function ProgressBar({ done, total, label, color, className = "" }: ProgressBarProps) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${done} de ${total} (${percent}%)`}
      className={`relative h-1.5 overflow-hidden rounded-full ${className}`}
    >
      <div
        className="absolute inset-0 bg-accent-chart opacity-15"
        style={color ? { background: color } : undefined}
      />
      <div
        className="relative h-full rounded-full bg-accent-chart transition-[width] duration-500 ease-out"
        style={{ width: `${percent}%`, ...(color ? { background: color } : {}) }}
      />
    </div>
  );
}
