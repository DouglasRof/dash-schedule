export const projectColors = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#0ea5e9",
  "#a855f7",
  "#ec4899",
  "#64748b",
];

/** Próxima cor da paleta, em rodízio. */
export const nextColor = (used: number) => projectColors[used % projectColors.length];
