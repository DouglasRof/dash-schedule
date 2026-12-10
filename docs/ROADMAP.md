# Roadmap

> **Status (dezembro de 2026):** as 6 fases e os extras (Pomodoro, anotações rápidas, Tascker Dev)
> estão prontos na `develop`. Próximo passo: o primeiro lançamento, v1.0.0
> ([guia](LANCAMENTO.md)).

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
- [x] Opacidade ajustável e posição arrastável da ilha (feitas na Fase 5)

## Fase 3: Feedback, estatísticas e rotinas ✅

- [x] **Rotinas**: tarefas que se repetem em dias da semana (ex.: "Beber água" de segunda a
      sexta). Cada dia vira uma tarefa normal, criada ao abrir o app ou virar o dia
  - Editar a rotina atualiza as tarefas pendentes; pausar e excluir removem as pendentes
  - Rotina de um dia passado não feita conta como "perdida": sai das listas (não acumula
    atrasadas), mas entra nas estatísticas
- [x] Barra de progresso do dia (Hoje) e do projeto no cabeçalho
- [x] Tela de estatísticas: concluídas hoje, últimos 7 dias, sequência (atual e recorde),
      atrasadas, gráfico de concluídas por dia (14 dias, com tooltip e tabela), cumprimento das
      rotinas, progresso por projeto, abertas por prioridade
- [x] Microanimações: checkbox ao concluir, transições de progresso; respeita "reduzir
      movimento" do Windows

## Fase 4: Importar e exportar ✅

- [x] Importar CSV (detecta `;` do Excel em português ou `,`; lê UTF-8 e Windows-1252), com
      mapeamento de colunas sugerido pelos cabeçalhos (pt/en)
- [x] Importar JSON: backup do próprio app (com rotinas e cores) ou lista simples de tarefas
- [x] Importar Markdown/texto: `- [ ]`/`- [x]`, itens recuados viram checklist, `# Título` vira
      projeto, atalhos `#tag`, `!alta`/`!media`/`!baixa` e `@hoje`/`@amanhã`/`@10/12`
- [x] Colar uma lista (várias linhas) no campo de nova tarefa abre a importação
- [x] Prévia: escolher quais itens entram; duplicadas sinalizadas e desmarcadas; datas
      inválidas avisadas; projeto padrão para itens sem projeto
- [x] Importação numa transação só (entra tudo ou nada); cria projetos e tags que faltarem
- [x] Exportar backup completo (JSON) e planilha (CSV para Excel), com diálogo "Salvar como"
- [ ] Importar exportações de Todoist e Trello (pós-1.0)

## Fase 5: Design, experiência de uso e Saúde ✅

- [x] **Saúde**: hábitos com horários no dia (água, remédio, outro), com dose/quantidade e dias
      da semana. Cada hábito aparece como uma tarefa em Hoje (e no painel flutuante): a do
      horário do período atual. Dá para marcar antes da hora (o lembrete daquele horário não
      toca); no meio do caminho até o próximo horário, a tarefa vira para o seguinte (ex.: 09:00
      e 14:00 → vira às 11:30). Passou da hora sem marcar: fica em vermelho até virar.
      Notificação do Windows em cada horário ainda não marcado
- [x] Tela de Saúde: linha do tempo do dia (marcar/desmarcar), cumprimento dos últimos 7 dias,
      cadastro com sugestões de horários; cartão de Saúde nas estatísticas
- [x] Configurações: tema Automático/Claro/Escuro (sem piscar ao abrir), opacidade da ilha,
      voltar a ilha para o meio, resumo diário e lembretes de saúde liga/desliga, iniciar com o
      Windows (sincronizado com o menu da bandeja), lista de atalhos
- [x] Ilha arrastável para cima e para baixo na borda (posição salva)
- [x] Atalhos: setas para navegar, Espaço para concluir, Ctrl+F busca, Ctrl+1…7 telas,
      Ctrl+, configurações, `?` ajuda
- [x] Foco visível para navegação por teclado

## Fase 6: Estabilização e lançamento ✅

- [x] Ícone próprio do app (`design/icon.svg`)
- [x] Backup automático do banco (um por dia, guardando 7), com Fazer backup agora e Abrir pasta
- [x] Testes de ponta a ponta (Playwright) dos fluxos principais, rodando no CI
- [x] Instalador NSIS/MSI em português, por usuário (sem administrador)
- [x] Atualização automática pelo GitHub Releases (ativa com a chave de assinatura)
- [x] Seção Sobre com a versão e Verificar atualizações
- [x] Manual de uso (`docs/MANUAL.md`) e guia de lançamento (`docs/LANCAMENTO.md`)
- [ ] Assinatura do executável (opcional: certificado ou Azure Trusted Signing)

## Pomodoro ✅

- [x] Cronômetro de foco e pausa na barra lateral (▶ ⏸ ⏭ ⟲), com focos do dia (🍅)
- [x] Focar numa tarefa a partir do painel de detalhes
- [x] Pausa começa sozinha depois do foco; pausa longa a cada N focos; tempos ajustáveis
- [x] Avisos agendados no Rust (pontuais mesmo com a janela escondida na bandeja)
- [x] Tempo restante no painel flutuante; Pomodoros e minutos de foco nas estatísticas

## Anotações rápidas ✅

- [x] Campo de anotações no painel flutuante, abaixo das tarefas; salva sozinho
      (com atraso de meio segundo e ao recolher o painel)

## Pós-1.0 (backlog)

Checklist modelo nas rotinas, sincronização na nuvem, Kanban, integração com calendário, versão mobile.
