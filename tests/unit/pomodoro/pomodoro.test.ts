import {
  addToHistory,
  advance,
  alarms,
  defaultConfig as cfg,
  formatClock,
  initialState,
  parseState,
  pause,
  remaining,
  reset,
  skip,
  start,
} from "@/features/pomodoro/pomodoro";

const MIN = 60_000;
const t0 = new Date(2026, 11, 9, 9, 0).getTime(); // 09:00 local

describe("pomodoro", () => {
  it("começa parado com 25 min; iniciar, pausar e continuar", () => {
    expect(remaining(initialState, t0, cfg)).toBe(25 * MIN);
    const running = start(initialState, t0, cfg);
    expect(remaining(running, t0 + 10 * MIN, cfg)).toBe(15 * MIN);

    const paused = pause(running, t0 + 10 * MIN, cfg);
    expect(paused).toMatchObject({ status: "paused", remainingMs: 15 * MIN, endsAt: null });
    expect(remaining(paused, t0 + 60 * MIN, cfg)).toBe(15 * MIN); // parado não corre

    const resumed = start(paused, t0 + 60 * MIN, cfg);
    expect(resumed.endsAt).toBe(t0 + 75 * MIN);
  });

  it("fim do foco: conta, e a pausa começa sozinha a partir do fim do foco", () => {
    const s = start(initialState, t0, cfg);
    // a tela só atualiza 2 min depois do fim: a pausa conta desde 09:25
    const { state, completedFocus } = advance(s, t0 + 27 * MIN, cfg);
    expect(completedFocus).toEqual(["2026-12-09"]);
    expect(state).toMatchObject({
      phase: "short",
      status: "running",
      cycle: 1,
      endsAt: t0 + 30 * MIN,
    });
  });

  it("fim da pausa: foco parado, esperando; a cada 4 focos, pausa longa", () => {
    let s = start(initialState, t0, cfg);
    s = advance(s, t0 + 30 * MIN, cfg).state; // foco + pausa curta terminados
    expect(s).toMatchObject({ phase: "focus", status: "idle", cycle: 1 });

    s = { ...s, cycle: 3 };
    s = advance(start(s, t0, cfg), t0 + 25 * MIN, cfg).state;
    expect(s).toMatchObject({ phase: "long", cycle: 4, endsAt: t0 + 40 * MIN });
    s = advance(s, t0 + 40 * MIN, cfg).state;
    expect(s).toMatchObject({ phase: "focus", status: "idle", cycle: 0 }); // sequência recomeça
  });

  it("vários ciclos de uma vez (app ficou fechado) não inventam focos", () => {
    const { completedFocus, state } = advance(start(initialState, t0, cfg), t0 + 5 * 60 * MIN, cfg);
    expect(completedFocus).toHaveLength(1); // o próximo foco espera o usuário
    expect(state.status).toBe("idle");
  });

  it("focar numa tarefa recomeça o foco; pular e reiniciar", () => {
    const s = start(start(initialState, t0, cfg), t0 + 5 * MIN, cfg, 42);
    expect(s).toMatchObject({ taskId: 42, phase: "focus", endsAt: t0 + 30 * MIN });

    const skipped = skip(s, t0 + 6 * MIN, cfg);
    expect(skipped).toMatchObject({ phase: "short", status: "running", cycle: 0 }); // pulado não conta
    expect(skip(skipped, t0 + 7 * MIN, cfg)).toMatchObject({ phase: "focus", status: "idle" });
    expect(reset(s)).toMatchObject({ phase: "focus", status: "idle", taskId: 42 });
  });

  it("avisos: fim do foco e fim da pausa que vem em seguida", () => {
    const list = alarms(start(initialState, t0, cfg), cfg);
    expect(list.map((a) => [a.at, a.title])).toEqual([
      [t0 + 25 * MIN, "Foco concluído! 🍅"],
      [t0 + 30 * MIN, "Pausa terminada"],
    ]);
    expect(list[0].body).toBe("Hora da pausa (5 min).");
    expect(alarms(initialState, cfg)).toEqual([]);
    expect(alarms(pause(start(initialState, t0, cfg), t0, cfg), cfg)).toEqual([]);
  });

  it("formato do relógio, leitura segura e histórico", () => {
    expect(formatClock(25 * MIN)).toBe("25:00");
    expect(formatClock(59_001)).toBe("01:00");
    expect(formatClock(0)).toBe("00:00");
    expect(parseState({ phase: "x", status: "running", endsAt: "a" })).toMatchObject({
      phase: "focus",
      status: "running",
      endsAt: null,
    });
    expect(parseState(null)).toEqual(initialState);
    const h = addToHistory(
      { "2026-01-01": 3, "2026-12-08": 1 },
      ["2026-12-09", "2026-12-09"],
      "2026-12-09",
    );
    expect(h).toEqual({ "2026-12-08": 1, "2026-12-09": 2 }); // mais de 60 dias sai
  });
});
