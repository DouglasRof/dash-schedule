import { Droplet, HeartPulse, Pill } from "lucide-react";
import type { HealthKind } from "@/types";

const icons = { water: Droplet, medicine: Pill, other: HeartPulse };
const colors = { water: "text-sky-500", medicine: "text-rose-500", other: "text-emerald-500" };

export function HealthIcon({
  kind,
  className = "size-4",
}: {
  kind: HealthKind;
  className?: string;
}) {
  const Icon = icons[kind];
  return <Icon className={`${className} shrink-0 ${colors[kind]}`} aria-hidden />;
}
