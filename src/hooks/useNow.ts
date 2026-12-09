import { useEffect, useState } from "react";
import { nowTime } from "@/features/health/schedule";

/** Hora atual "HH:MM", atualizada a cada 20 s (para os horários de saúde aparecerem na hora). */
export function useNow(): string {
  const [now, setNow] = useState(() => nowTime());
  useEffect(() => {
    const id = setInterval(() => setNow(nowTime()), 20_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
