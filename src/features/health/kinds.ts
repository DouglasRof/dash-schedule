import type { HealthKind } from "@/types";

export const healthKinds: { value: HealthKind; label: string }[] = [
  { value: "water", label: "Água" },
  { value: "medicine", label: "Remédio" },
  { value: "other", label: "Outro" },
];
