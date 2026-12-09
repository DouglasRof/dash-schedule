# Tascker

Gerenciador de tarefas diárias para desktop (Windows). Ele fica na bandeja do sistema, tem um modo
flutuante e mostra o seu progresso, tudo com um design minimalista.

> Status: **v1.0** · [Manual de uso](docs/MANUAL.md) · [Roadmap](docs/ROADMAP.md) ·
> [Como lançar uma versão](docs/LANCAMENTO.md)

## Stack

- [Tauri 2](https://tauri.app) (Rust): shell nativo, bandeja, janela flutuante
- React 19 + TypeScript + Vite
- Tailwind CSS 4
- Vitest + Testing Library
- SQLite (rusqlite) no backend Rust
- Zustand (estado) e lucide-react (ícones)

## Uso

- **Fechar a janela** não encerra o app: ele continua na bandeja (perto do relógio). Para sair,
  clique com o botão direito no ícone e escolha **Sair**.
- **`Ctrl+Alt+Y`** (de qualquer lugar): abre o app com o cursor em "nova tarefa".
- **Atalhos**: `Ctrl+N` nova tarefa, `Ctrl+F` buscar, `↑`/`↓` navegar, `Espaço` concluir,
  `Ctrl+1…7` trocar de tela, `?` ver todos.
- **Modo flutuante**: botão no rodapé da barra lateral (ou no menu da bandeja). A janela some e
  fica uma ilha pequena colada na borda direita da tela; clique nela para ver as tarefas de
  hoje. Clicar fora, `Esc` ou X recolhe. Para voltar à janela normal, use o botão ⤢ do painel.

- **Saúde**: água, remédios e outros hábitos com horários. Cada hábito aparece como tarefa em
  Hoje: marque (mesmo antes da hora) e o lembrete daquele horário não toca; no meio do caminho
  até o próximo horário, aparece a tarefa seguinte.
- **Configurações**: tema claro/escuro/automático, notificações, iniciar com o Windows,
  opacidade da ilha. A ilha do modo flutuante pode ser arrastada na borda.
- **Pomodoro**: cronômetro de foco na barra lateral; foque numa tarefa pelo painel de detalhes.
- **Rotinas**: tarefas que se repetem nos dias escolhidos (ex.: "Ler e-mails" nos dias úteis).
  A tarefa do dia aparece em Hoje automaticamente.
- **Estatísticas**: seu ritmo nos últimos dias, sequência, rotinas e projetos.

- **Importar e exportar**: traga tarefas de planilhas (CSV), listas em Markdown/texto ou de um
  backup (JSON). Colar várias linhas no campo de nova tarefa também importa. Exporte um backup
  completo ou uma planilha para o Excel.

## Pré-requisitos

- Node.js 22+
- Rust (stable) via [rustup](https://rustup.rs)
- Windows: [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
  e WebView2 (já vem no Windows 10/11)

Detalhes: https://tauri.app/start/prerequisites/

## Começando

```bash
npm install
npm run app:dev      # abre o Tascker Dev (dados separados do app instalado)
```

## Scripts

| Script              | O que faz                           |
| ------------------- | ----------------------------------- |
| `npm run app:dev`   | App desktop com hot reload          |
| `npm run app:build` | Gera o instalador (`.msi` / `.exe`) |
| `npm run dev`       | Só o frontend no navegador          |
| `npm test`          | Testes do frontend (Vitest)         |
| `npm run lint`      | ESLint                              |
| `npm run format`    | Prettier                            |
| `npm run typecheck` | Checagem de tipos                   |
| `npm run rust:lint` | Clippy (Rust)                       |
| `npm run rust:test` | Testes do Rust                      |

## Estrutura de pastas

```
├── .github/              # CI/CD, templates de PR e issue
├── docs/                 # roadmap e decisões de arquitetura (ADRs)
├── src/                  # frontend (React)
│   ├── app/              # componente raiz, rotas, providers
│   ├── components/       # UI reutilizável (Button, ProgressBar…)
│   ├── features/         # um módulo por domínio
│   │   ├── tasks/
│   │   ├── projects/
│   │   ├── import/
│   │   └── stats/
│   ├── hooks/
│   ├── services/         # chamadas ao backend (invoke) / banco
│   ├── store/            # estado global
│   ├── styles/
│   ├── types/
│   └── utils/
├── src-tauri/            # backend nativo (Rust)
│   ├── src/commands/     # comandos expostos ao frontend
│   ├── migrations/       # migrações SQL versionadas
│   └── tauri.conf.json
└── tests/
    ├── unit/
    └── e2e/
```

## Contribuindo

Leia o [CONTRIBUTING.md](CONTRIBUTING.md): fluxo de branches, padrão de commits e versionamento.
