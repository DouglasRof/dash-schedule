import { useEffect, useState } from "react";
import { todayISO } from "@/utils/date";

/** Data de hoje (`YYYY-MM-DD`). Atualiza sozinha na virada do dia, já que o app fica aberto o dia todo. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const id = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(id);
  }, []);
  return today;
}
