import { useEffect, useState } from "react";

/**
 * `Date.now()` atualizado a cada segundo enquanto `active` (ex.: cronômetro
 * rodando). Parado, devolve o último valor (o cronômetro parado não usa a hora).
 */
export function useClockMs(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
