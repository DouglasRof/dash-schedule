/** Atalhos de teclado (mostrados na ajuda `?` e nas configurações). */
export const SHORTCUTS: { keys: string; action: string }[] = [
  {
    // No Tascker Dev (desenvolvimento) o atalho global tem Shift, para não brigar com o instalado
    keys: import.meta.env.DEV ? "Ctrl+Alt+Shift+Y" : "Ctrl+Alt+Y",
    action: "Abrir o app de qualquer lugar (nova tarefa)",
  },
  { keys: "Ctrl+N", action: "Nova tarefa" },
  { keys: "Ctrl+F", action: "Buscar" },
  { keys: "↑ / ↓", action: "Navegar pelas tarefas" },
  { keys: "Espaço", action: "Concluir / reabrir a tarefa selecionada" },
  { keys: "Esc", action: "Fechar detalhes / sair do campo" },
  { keys: "Ctrl+1 … Ctrl+4", action: "Hoje, Próximas, Todas, Concluídas" },
  { keys: "Ctrl+5", action: "Saúde" },
  { keys: "Ctrl+6", action: "Rotinas" },
  { keys: "Ctrl+7", action: "Estatísticas" },
  { keys: "Ctrl+,", action: "Configurações" },
  { keys: "?", action: "Mostrar os atalhos" },
];
