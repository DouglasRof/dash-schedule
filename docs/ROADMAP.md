# Roadmap

| Fase | Entrega                                                                | Versão       |
| ---- | ---------------------------------------------------------------------- | ------------ |
| 0    | Fundação: projeto, estrutura de pastas, Git, lint, testes, CI/CD       | `v0.1.0`     |
| 1    | MVP de tarefas: CRUD, checklist, projetos, tags, visões Hoje/Próximas  | `v0.2.0`     |
| 2    | Windows: bandeja, segundo plano, janela flutuante, atalho global       | `v0.3.0`     |
| 3    | Feedback: barras de progresso, painel de estatísticas, streak          | `v0.4.0`     |
| 4    | Importar/exportar: CSV, JSON, Markdown, colar lista                    | `v0.5.0`     |
| 5    | Design: design system, tema claro/escuro, atalhos, acessibilidade      | `v0.6.0`     |
| 6    | Lançamento: testes e2e, instalador, atualização automática, assinatura | **`v1.0.0`** |

## Fase 0: Fundação ✅

- [x] Projeto Tauri 2 + React + TypeScript + Vite
- [x] Estrutura de pastas por domínio
- [x] Git com `main` / `develop`, Conventional Commits (commitlint + Husky)
- [x] ESLint, Prettier, rustfmt, Clippy
- [x] Vitest + Testing Library
- [x] CI no GitHub Actions (frontend no Ubuntu, Rust no Windows)
- [x] Release automático (release-please + tauri-action) com CHANGELOG e SemVer

## Fase 1: MVP de tarefas ✅

- [x] Banco SQLite com migrações versionadas (ADR 0002)
- [x] Projetos, tarefas, checklist e tags: CRUD completo
- [x] Visões: Hoje (inclui atrasadas e concluídas hoje), Próximas, Todas, Concluídas, por projeto
- [x] Adição rápida (herda a data de hoje ou o projeto da visão atual)
- [x] Painel de detalhes: vencimento, projeto, prioridade, tags, notas, checklist
- [x] Busca (ignora acentos) e filtros por prioridade e tag
- [x] Atalhos: `Ctrl+N` (nova tarefa), `Esc` (fechar detalhes)
- [x] Testes: 18 no Rust, 24 no frontend (incluindo um fluxo completo da UI)

## Fase 2: Integração com o Windows ✅

- [x] Ícone na bandeja: clique esquerdo abre o app; menu com Abrir, Nova tarefa, Modo flutuante,
      Iniciar com o Windows, Sair
- [x] Segundo plano: fechar a janela (X ou Alt+F4) esconde na bandeja; só "Sair" encerra
- [x] Modo flutuante: a janela some e fica uma ilha preta pequena colada na borda direita da
      tela; clicar na ilha faz ela crescer até virar o painel com as tarefas e o progresso do
      dia; clicar fora, `Esc` ou X encolhe de volta; sem botão na barra de tarefas (só o modo
      janela normal tem)
- [x] Atalho global `Ctrl+Alt+Y`: abre o app pronto para adicionar tarefa (ou esconde, se já em foco)
- [x] Início automático com o Windows (abre direto na bandeja)
- [x] Instância única: abrir o app de novo só mostra a janela existente
- [x] Lembra posição e tamanho das janelas
- [x] Notificação diária (a partir das 8h) com as tarefas de hoje e atrasadas
- [x] Janelas sincronizadas: o que muda numa aparece na outra
- [ ] Opacidade ajustável e posição arrastável da ilha (adiadas para a Fase 5)

## Pós-1.0 (backlog)

Tarefas recorrentes, Pomodoro, sincronização na nuvem, Kanban, integração com calendário, versão mobile.
