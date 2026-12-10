import { useEffect, useState, type ReactNode } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  appVersion,
  autostartEnabled,
  backupNow,
  isDesktop,
  openBackupsFolder,
  resetIslandPosition,
  setAutostart,
} from "@/services/desktop";
import { checkForUpdate, installUpdate, type UpdateCheck } from "@/services/updates";
import { useAppStore } from "@/store/appStore";
import type { Theme } from "./settings";
import { SHORTCUTS } from "./shortcuts";

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Automático", icon: Monitor },
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
];

export function SettingsView() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [autostart, setAutostartState] = useState<boolean | null>(null);
  const [version, setVersion] = useState("");
  const [backupPath, setBackupPath] = useState<string | null>(null);
  const [update, setUpdate] = useState<UpdateCheck | "checking" | null>(null);

  useEffect(() => {
    void autostartEnabled().then(setAutostartState);
    void appVersion()
      .then(setVersion)
      .catch(() => setVersion(""));
  }, []);

  return (
    <div className="flex max-w-2xl flex-col gap-6 pb-4">
      <Section title="Aparência">
        <Row label="Tema" hint="Automático segue o tema do Windows.">
          <div className="flex gap-1" role="radiogroup" aria-label="Tema">
            {themes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={settings.theme === value}
                onClick={() => void updateSettings({ theme: value })}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${
                  settings.theme === value
                    ? "bg-neutral-200 font-medium dark:bg-neutral-700"
                    : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </Row>
      </Section>

      <Section title="Modo flutuante">
        <Row label="Opacidade da ilha" hint="Deixe a ilha mais discreta na borda da tela.">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="range"
              min={40}
              max={100}
              step={5}
              value={Math.round(settings.islandOpacity * 100)}
              onChange={(e) => void updateSettings({ islandOpacity: Number(e.target.value) / 100 })}
              aria-label="Opacidade da ilha"
              className="w-40 accent-accent"
            />
            <span className="w-10 text-right text-neutral-500 tabular-nums">
              {Math.round(settings.islandOpacity * 100)}%
            </span>
          </label>
        </Row>
        <Row label="Posição da ilha" hint="Arraste a ilha para cima ou para baixo na borda.">
          <button
            type="button"
            onClick={() => void resetIslandPosition()}
            className="rounded-md px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Voltar para o meio
          </button>
        </Row>
      </Section>

      <Section title="Pomodoro">
        {(
          [
            ["pomodoroFocus", "Foco", "minutos", 1, 180],
            ["pomodoroShortBreak", "Pausa curta", "minutos", 1, 60],
            ["pomodoroLongBreak", "Pausa longa", "minutos", 1, 120],
            ["pomodoroLongEvery", "Pausa longa a cada", "focos", 2, 12],
          ] as const
        ).map(([key, label, unit, min, max]) => (
          <Row key={key} label={label}>
            <label className="flex items-center gap-2 text-sm text-neutral-500">
              <input
                type="number"
                min={min}
                max={max}
                value={settings[key]}
                aria-label={label}
                onChange={(e) => {
                  const value = Math.round(Number(e.target.value));
                  if (value >= min && value <= max) void updateSettings({ [key]: value });
                }}
                className="w-16 rounded-md bg-neutral-100 px-2 py-1 text-right text-neutral-900 tabular-nums outline-none focus:ring-1 focus:ring-accent dark:bg-neutral-800 dark:text-neutral-100"
              />
              {unit}
            </label>
          </Row>
        ))}
      </Section>

      <Section title="Notificações">
        <Row label="Resumo do dia" hint="Às 8h, as tarefas de hoje e as atrasadas.">
          <Switch
            label="Resumo do dia"
            checked={settings.dailyReminder}
            onChange={(v) => void updateSettings({ dailyReminder: v })}
          />
        </Row>
        <Row label="Lembretes de saúde" hint="Um aviso em cada horário (água, remédio…).">
          <Switch
            label="Lembretes de saúde"
            checked={settings.healthReminders}
            onChange={(v) => void updateSettings({ healthReminders: v })}
          />
        </Row>
      </Section>

      {isDesktop() && (
        <Section title="Sistema">
          <Row label="Iniciar com o Windows" hint="Abre direto na bandeja, ao lado do relógio.">
            <Switch
              label="Iniciar com o Windows"
              checked={autostart ?? false}
              disabled={autostart === null}
              onChange={(v) => void setAutostart(v).then(setAutostartState)}
            />
          </Row>
        </Section>
      )}

      <Section title="Backup">
        <Row
          label="Backup automático"
          hint="Uma cópia do banco por dia, guardando as 7 últimas. Para levar para outro PC, use Importar e exportar."
        >
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => void backupNow().then(setBackupPath)}
              className="rounded-md px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Fazer backup agora
            </button>
            {isDesktop() && (
              <button
                type="button"
                onClick={() => void openBackupsFolder()}
                className="rounded-md px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Abrir pasta
              </button>
            )}
          </div>
        </Row>
        {backupPath && (
          <p role="status" className="px-4 py-2 text-xs text-neutral-500">
            Salvo em <span className="font-mono">{backupPath}</span>
          </p>
        )}
      </Section>

      <Section title="Sobre">
        <Row label="Tascker" hint={version ? `Versão ${version}` : undefined}>
          {update && typeof update === "object" && update.status === "available" ? (
            <button
              type="button"
              onClick={() => void installUpdate(update.update)}
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white"
            >
              Instalar versão {update.version}
            </button>
          ) : (
            <button
              type="button"
              disabled={update === "checking"}
              onClick={() => {
                setUpdate("checking");
                void checkForUpdate().then(setUpdate);
              }}
              className="rounded-md px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              {update === "checking" ? "Verificando…" : "Verificar atualizações"}
            </button>
          )}
        </Row>
        {update && typeof update === "object" && update.status !== "available" && (
          <p role="status" className="px-4 py-2 text-xs text-neutral-500">
            {update.status === "up-to-date" ? "Você está na versão mais recente." : update.reason}
          </p>
        )}
      </Section>

      <Section title="Atalhos de teclado">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 px-4 py-3 text-sm">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="contents">
              <dt>
                <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-xs dark:border-neutral-700 dark:bg-neutral-800">
                  {s.keys}
                </kbd>
              </dt>
              <dd className="text-neutral-600 dark:text-neutral-300">{s.action}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
        {children}
      </div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div>
        <p className="text-sm">{label}</p>
        {hint && <p className="text-xs text-neutral-500">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
        checked ? "bg-accent" : "bg-neutral-300 dark:bg-neutral-600"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4" : ""
        }`}
      />
    </button>
  );
}
