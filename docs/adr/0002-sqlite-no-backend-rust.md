# ADR 0002: SQLite gerenciado pelo backend Rust

- Status: aceito
- Data: 2026-12-08

## Contexto

O roadmap previa o `tauri-plugin-sql`, em que o frontend escreve SQL e o envia ao banco. Isso
espalha consultas pelo código da UI e só permite testar a camada de dados com o app rodando.

## Decisão

O banco SQLite (via `rusqlite`, compilado junto com o app) fica no lado **Rust**:

- `src-tauri/migrations/NNNN_*.sql`: migrações versionadas, aplicadas na abertura e controladas por
  `PRAGMA user_version`. Uma migração já lançada nunca é editada: cria-se uma nova.
- `src-tauri/src/db/`: um repositório por entidade, com validação e testes num banco em memória.
- `src-tauri/src/commands/`: comandos Tauri finos que só delegam para `db`.
- O frontend chama os comandos pela interface `Backend` (`src/services/backend.ts`). Fora do Tauri
  (navegador e testes) é usada uma implementação em memória com as mesmas regras.

O arquivo fica em `%APPDATA%\com.taskapp.desktop\tasks.db`.

## Consequências

- Regras de dados testadas com `cargo test`, sem abrir o app.
- A UI pode ser desenvolvida no navegador (`npm run dev`) com dados de exemplo.
- Mudanças de schema exigem alterar Rust e TypeScript (`src/types`) juntos.
- O backend em memória precisa acompanhar as regras do Rust.
