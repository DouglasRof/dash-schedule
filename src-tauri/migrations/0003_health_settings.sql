-- Fase 5: saúde (hábitos com horários no dia) e configurações

CREATE TABLE health_habits (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  -- Ícone/tipo: água, remédio ou outro
  kind        TEXT    NOT NULL DEFAULT 'water' CHECK (kind IN ('water', 'medicine', 'other')),
  -- Quantidade livre: "500 ml", "1 comprimido"
  dose        TEXT    NOT NULL DEFAULT '',
  -- Horários "HH:MM" separados por vírgula, em ordem: "09:00,14:00,18:00"
  times       TEXT    NOT NULL,
  weekdays    INTEGER NOT NULL DEFAULT 127 CHECK (weekdays BETWEEN 1 AND 127),
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Cada horário marcado como feito
CREATE TABLE health_doses (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  habit_id  INTEGER NOT NULL REFERENCES health_habits(id) ON DELETE CASCADE,
  date      TEXT    NOT NULL,
  time      TEXT    NOT NULL,
  taken_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (habit_id, date, time)
);

CREATE INDEX idx_health_doses_date ON health_doses(date);

-- Configurações: chave → valor em JSON
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
