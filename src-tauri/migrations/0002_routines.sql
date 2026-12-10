-- Fase 3: rotinas (tarefas que se repetem em dias da semana)

CREATE TABLE routines (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT    NOT NULL,
  description  TEXT    NOT NULL DEFAULT '',
  priority     INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
  project_id   INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  -- Dias da semana em bits: 1 = segunda, 2 = terça, 4 = quarta … 64 = domingo
  weekdays     INTEGER NOT NULL CHECK (weekdays BETWEEN 1 AND 127),
  active       INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE routine_tags (
  routine_id  INTEGER NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  tag_id      INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (routine_id, tag_id)
);

-- Cada dia de uma rotina vira uma tarefa normal, ligada à rotina
ALTER TABLE tasks ADD COLUMN routine_id INTEGER REFERENCES routines(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX idx_tasks_routine_day ON tasks(routine_id, due_date)
  WHERE routine_id IS NOT NULL;

-- Dias em que o usuário excluiu a tarefa da rotina: não recriar
CREATE TABLE routine_skips (
  routine_id  INTEGER NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  date        TEXT    NOT NULL,
  PRIMARY KEY (routine_id, date)
);
