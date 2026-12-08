import type { Priority } from "@/types";

export const priorities: { value: Priority; label: string; color: string | undefined }[] = [
  { value: 0, label: "Nenhuma", color: undefined },
  { value: 1, label: "Baixa", color: "#0ea5e9" },
  { value: 2, label: "Média", color: "#f59e0b" },
  { value: 3, label: "Alta", color: "#ef4444" },
];

export const priorityColor = (p: Priority) => priorities[p].color;
export const priorityLabel = (p: Priority) => priorities[p].label;
