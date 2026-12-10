# Manual do Tascker

Gerenciador de tarefas diárias para Windows. Ele fica na bandeja (perto do relógio) e tem um modo
flutuante discreto.

## Primeiros passos

- **Adicionar tarefa:** digite no campo do topo e aperte Enter. Na tela **Hoje**, a tarefa já vem
  com a data de hoje; dentro de um projeto, já entra nele.
- **Detalhes:** clique numa tarefa para editar vencimento, projeto, prioridade, tags, notas e
  checklist.
- **Concluir:** clique no círculo, ou selecione com `↑`/`↓` e aperte `Espaço`.

## Telas

| Tela                | Para que serve                                                          |
| ------------------- | ----------------------------------------------------------------------- |
| Hoje                | O que vence hoje, as atrasadas, as rotinas do dia e os hábitos de saúde |
| Próximas            | Tarefas com data futura                                                 |
| Todas               | Todas as tarefas abertas                                                |
| Concluídas          | Histórico                                                               |
| Saúde               | Água, remédios e outros hábitos com horário                             |
| Rotinas             | Tarefas que se repetem em dias da semana                                |
| Estatísticas        | Seu ritmo: por dia, sequência, rotinas, saúde, projetos                 |
| Importar e exportar | Planilhas, listas, backup                                               |
| Configurações       | Tema, notificações, iniciar com o Windows, backup, atualizações         |

## Saúde

Cadastre um hábito (ex.: **Beber água**, 500 ml, às 09:00, 14:00 e 18:00). Cada hábito aparece
como uma **tarefa em Hoje** e no painel flutuante: a do horário atual.

- Dá para **marcar antes da hora**. O lembrete daquele horário não toca.
- No **meio do caminho até o próximo horário**, a tarefa vira para o seguinte (com 09:00 e 14:00,
  vira às 11:30).
- Passou da hora sem marcar: fica em **vermelho** até virar.
- Uma **notificação** chega em cada horário ainda não marcado (dá para desligar nas Configurações).

## Pomodoro

Um cronômetro de foco fica no rodapé da barra lateral: **25 min de foco**, pausa de **5 min** e,
a cada 4 focos, pausa de **15 min** (os tempos se ajustam nas Configurações).

- **▶** inicia ou continua, **⏸** pausa, **⏭** pula a fase, **⟲** reinicia.
- No painel de uma tarefa, **Focar nesta tarefa** liga o Pomodoro a ela.
- Quando o foco termina, chega uma notificação e a pausa começa sozinha. No fim da pausa vem
  outro aviso, e o próximo foco espera você iniciar.
- No painel flutuante, o cabeçalho tem o botão do Pomodoro: **▶ 25:00** inicia, e com ele
  rodando um clique pausa ou continua.
- 🍅 mostra os focos concluídos hoje; as Estatísticas mostram os minutos de foco do dia.

## Rotinas

Tarefas que se repetem, como "Ler e-mails" nos dias úteis. A tarefa do dia aparece em Hoje ao
abrir o app.

- **Editar** a rotina muda as tarefas ainda pendentes.
- **Pausar** ou **excluir** remove as pendentes.
- Rotina de um dia que passou sem ser feita não acumula como atrasada; ela só conta nas
  estatísticas.

## Modo flutuante

Botão **Modo flutuante** no rodapé da barra lateral, ou no menu da bandeja. A janela some e fica
uma **ilha** pequena na borda direita da tela.

- **Clique** na ilha para ver as tarefas e a saúde de hoje.
- **Clique fora**, `Esc` ou **X** recolhe o painel.
- **Arraste** a ilha para cima ou para baixo para mudar a posição.
- **Anotações:** abaixo das tarefas, um campo para colar ou escrever algo rápido (um telefone,
  um link). Salva sozinho e continua lá ao recolher o painel ou fechar o app.
- O botão **⤢** volta para a janela normal.
- A opacidade da ilha se ajusta nas Configurações.

## Bandeja e segundo plano

Fechar a janela **não encerra** o app: ele continua na bandeja. Para sair, clique com o botão
direito no ícone e escolha **Sair**. Também pelo menu da bandeja: nova tarefa, modo flutuante e
iniciar com o Windows.

## Importar e exportar

- **Importar:** planilha CSV (do Excel), lista em Markdown ou texto, ou um backup JSON. Sempre
  com prévia antes de gravar.
- **Colar uma lista** (várias linhas) no campo de nova tarefa também abre a importação.
- Atalhos nas listas: `#tag`, `!alta`, `!media` ou `!baixa`, e `@hoje`, `@amanhã` ou `@10/12`.
  Itens recuados viram checklist e `# Título` vira projeto.
- **Exportar:** backup completo (JSON), que dá para importar de volta, ou planilha (CSV).

## Backup

O app guarda **uma cópia do banco por dia** (as 7 últimas) em
`%APPDATA%\com.taskapp.desktop\backups`. Nas Configurações há **Fazer backup agora** e **Abrir
pasta**.

Para restaurar uma cópia:

1. Feche o app (**Sair** na bandeja).
2. Copie o arquivo `tasks-AAAA-MM-DD.db` desejado para a pasta acima dela, com o nome `tasks.db`.

## Atalhos de teclado

| Atalho         | Ação                                        |
| -------------- | ------------------------------------------- |
| `Ctrl+Alt+Y`   | Abrir o app de qualquer lugar (nova tarefa) |
| `Ctrl+N`       | Nova tarefa                                 |
| `Ctrl+F`       | Buscar                                      |
| `↑` / `↓`      | Navegar pelas tarefas                       |
| `Espaço`       | Concluir ou reabrir a tarefa selecionada    |
| `Esc`          | Fechar detalhes ou sair do campo            |
| `Ctrl+1` … `4` | Hoje, Próximas, Todas, Concluídas           |
| `Ctrl+5`       | Saúde                                       |
| `Ctrl+6`       | Rotinas                                     |
| `Ctrl+7`       | Estatísticas                                |
| `Ctrl+,`       | Configurações                               |
| `?`            | Mostrar os atalhos                          |
