import { useEffect, useState } from "react";
import { getAppInfo, type AppInfo } from "@/services/app";

export default function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    getAppInfo()
      .then(setInfo)
      .catch(() => setInfo(null)); // fora do Tauri (ex.: navegador/testes)
  }, []);

  return (
    <main className="flex h-screen flex-col items-center justify-center gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">Task App</h1>
      <p className="text-sm text-neutral-500">{info ? `v${info.version}` : "Fase 0: fundação"}</p>
    </main>
  );
}
