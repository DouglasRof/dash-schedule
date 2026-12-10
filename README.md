# Tascker

Gerenciador de tarefas diárias para Windows: tarefas, rotinas, saúde e Pomodoro, num app leve que
fica na bandeja e tem um modo flutuante discreto na borda da tela.

[![CI](https://github.com/DouglasRof/dash-schedule/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/DouglasRof/dash-schedule/actions/workflows/ci.yml)
· [Manual de uso](docs/MANUAL.md) · [Roadmap](docs/ROADMAP.md) ·
[Como lançar uma versão](docs/LANCAMENTO.md)

![Tela Hoje com tarefas, saúde, rotinas e o cronômetro Pomodoro](docs/screenshots/hoje.png)

## Status

| Item                         | Situação                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Funcionalidades da v1.0      | ✅ Prontas (as 6 fases do [roadmap](docs/ROADMAP.md), mais Pomodoro e anotações)                                      |
| Testes                       | ✅ 101 unitários (Vitest), 6 de ponta a ponta (Playwright), 38 no Rust                                                |
| Instalador                   | ✅ Gerado localmente (`npm run app:build`); automático no lançamento                                                  |
| Primeiro lançamento (v1.0.0) | ⏳ A fazer: PR `develop` → `main` ([guia](docs/LANCAMENTO.md))                                                        |
| Atualização automática       | ⏳ Pronta no código; falta gerar a chave de assinatura ([guia](docs/LANCAMENTO.md#2-chave-da-atualização-automática)) |
| Assinatura do executável     | ⏳ Pendente (sem ela, o Windows avisa ao abrir um instalador baixado)                                                 |

## Funcionalidades

- **Tarefas:** adição rápida, vencimento, prioridade, projetos, tags, notas e checklist. Visões
  Hoje, Próximas, Todas e Concluídas, com busca e filtros.
- **Rotinas:** tarefas que se repetem em dias da semana (ex.: "Ler e-mails" nos dias úteis). A do
  dia aparece em Hoje sozinha.
- **Saúde:** água, remédios e outros hábitos com horários. Cada hábito vira uma tarefa em Hoje,
  dá para marcar antes da hora, e chega uma notificação em cada horário.
- **Pomodoro:** cronômetro de foco e pausa, ligado a uma tarefa se você quiser, com avisos
  pontuais mesmo com o app na bandeja.
- **Modo flutuante:** a janela vira uma ilha pequena na borda da tela. Um clique abre as tarefas
  de hoje, a saúde, o Pomodoro e um campo de anotações rápidas.
- **Estatísticas:** concluídas por dia, sequência de dias, rotinas, saúde, projetos e Pomodoros.
- **Importar e exportar:** planilhas (CSV do Excel), listas em Markdown/texto e backup JSON, com
  prévia antes de importar. Colar uma lista no campo de nova tarefa também importa.
- **No Windows:** fica na bandeja ao fechar, atalho global `Ctrl+Alt+Y`, inicia com o Windows
  (opcional), notificações, backup automático diário do banco, tema claro/escuro/automático e
  atalhos de teclado (`?` mostra todos).

| Modo flutuante                                             | Saúde                                |
| ---------------------------------------------------------- | ------------------------------------ |
| ![Painel flutuante](docs/screenshots/painel-flutuante.png) | ![Saúde](docs/screenshots/saude.png) |

| Estatísticas                                       | Importar                                   |
| -------------------------------------------------- | ------------------------------------------ |
| ![Estatísticas](docs/screenshots/estatisticas.png) | ![Importar](docs/screenshots/importar.png) |

![Configurações no tema escuro](docs/screenshots/configuracoes-escuro.png)

## Instalar

Ainda não há versão publicada em **Releases**. Por enquanto, gere o instalador no seu PC (veja
[Desenvolvimento](#desenvolvimento)) e rode
`src-tauri\target\release\bundle\nsis\Tascker_<versão>_x64-setup.exe`. Ele instala só para o seu
usuário, sem pedir administrador. Instalar por cima de uma versão anterior mantém os dados.

Os dados ficam em `%APPDATA%\com.taskapp.desktop` (banco `tasks.db` e a pasta `backups`).

## Desenvolvimento

### Pré-requisitos

- Node.js 22+
- Rust (stable) via [rustup](https://rustup.rs)
- Windows: [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
  e WebView2 (já vem no Windows 10/11)

### Começando

```bash
npm install
npm run app:dev      # abre o Tascker Dev
```

O **Tascker Dev** tem ícone laranja, selo "DEV", banco próprio e atalho `Ctrl+Alt+Shift+Y`. Ele
roda ao lado do Tascker instalado sem mexer nas suas tarefas reais.

### Scripts

| Script                 | O que faz                                                                  |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm run app:dev`      | Tascker Dev, com hot reload e dados separados                              |
| `npm run app:dev:real` | Desenvolvimento usando os dados do app instalado (feche o instalado antes) |
| `npm run app:build`    | Gera o instalador da versão normal (`.exe` e `.msi`)                       |
| `npm run dev`          | Só a interface no navegador, com dados de exemplo em memória               |
| `npm test`             | Testes unitários e de componentes (Vitest)                                 |
| `npm run test:e2e`     | Testes de ponta a ponta no navegador (Playwright)                          |
| `npm run lint`         | ESLint                                                                     |
| `npm run typecheck`    | Checagem de tipos                                                          |
| `npm run format`       | Prettier                                                                   |
| `npm run rust:lint`    | Clippy (Rust)                                                              |
| `npm run rust:test`    | Testes do Rust                                                             |

### Stack

- [Tauri 2](https://tauri.app) (Rust): janelas, bandeja, atalho global, notificações, diálogos,
  atualizador
- SQLite (rusqlite) no lado Rust, com migrações versionadas
- React 19, TypeScript, Vite, Tailwind CSS 4, Zustand, lucide-react
- Vitest + Testing Library e Playwright

### Estrutura de pastas

```
├── .github/              # CI (lint, testes, e2e, Rust) e release automático
├── design/               # ícones (normal e Dev) em SVG
├── docs/                 # manual, roadmap, guia de lançamento, ADRs, prints
├── src/                  # interface (React)
│   ├── app/              # telas principais: App, FloatingApp, barra lateral
│   ├── components/       # componentes reutilizáveis (Checkbox, ProgressBar)
│   ├── features/         # um módulo por área
│   │   ├── tasks/        #   tarefas, lista, detalhes, filtros
│   │   ├── projects/     #   projetos
│   │   ├── routines/     #   rotinas
│   │   ├── health/       #   saúde
│   │   ├── pomodoro/     #   Pomodoro
│   │   ├── notes/        #   anotações rápidas
│   │   ├── stats/        #   estatísticas e gráfico
│   │   ├── io/           #   importar e exportar
│   │   └── settings/     #   configurações e atalhos
│   ├── hooks/            # relógio, tema, lembretes
│   ├── services/         # backends (Tauri e memória), integração com o Windows
│   ├── store/            # estado global (Zustand)
│   ├── styles/
│   ├── types/
│   └── utils/
├── src-tauri/            # lado nativo (Rust)
│   ├── migrations/       # migrações SQL
│   ├── src/db/           # repositórios por entidade (com testes)
│   ├── src/commands/     # comandos chamados pela interface
│   ├── tauri.conf.json   # configuração da versão normal
│   └── tauri.dev.conf.json  # Tascker Dev
└── tests/
    ├── unit/             # Vitest
    └── e2e/              # Playwright
```

## Contribuindo

Leia o [CONTRIBUTING.md](CONTRIBUTING.md): fluxo de branches, padrão de commits e versionamento.

## Licença

[MIT](LICENSE)
