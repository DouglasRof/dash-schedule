import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/app/App";

// Fora do Tauri o app usa o backend em memória (sem dados de exemplo nos testes).
describe("App", () => {
  it("fluxo principal: criar tarefa, checklist, concluir e projetos", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "Hoje" })).toBeInTheDocument();
    expect(await screen.findByText("Nada para hoje. Aproveite o dia!")).toBeInTheDocument();

    // adição rápida na visão Hoje já define o vencimento para hoje
    await user.type(screen.getByLabelText("Nova tarefa"), "Enviar relatório{Enter}");
    const list = screen.getByRole("list", { name: "Tarefas" });
    expect(within(list).getByText("Enviar relatório")).toBeInTheDocument();
    expect(within(list).getByText("Hoje")).toBeInTheDocument();

    // abre os detalhes e adiciona itens ao checklist
    await user.click(within(list).getByText("Enviar relatório"));
    const detail = screen.getByRole("complementary", { name: "Detalhes da tarefa" });
    await user.type(within(detail).getByLabelText("Novo item do checklist"), "Juntar dados{Enter}");
    await user.type(within(detail).getByLabelText("Novo item do checklist"), "Revisar{Enter}");
    await user.click(within(detail).getByRole("checkbox", { name: "Juntar dados" }));
    expect(within(list).getByText("1/2")).toBeInTheDocument();

    // conclui pela lista: continua visível em Hoje, riscada
    await user.click(within(list).getByRole("checkbox", { name: 'Concluir "Enviar relatório"' }));
    expect(
      within(list).getByRole("checkbox", { name: 'Reabrir "Enviar relatório"' }),
    ).toBeChecked();
    expect(screen.getByText(/1 de 1 concluídas hoje/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progresso do dia" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );

    // cria um projeto e adiciona tarefa nele
    await user.click(screen.getByRole("button", { name: "Novo projeto" }));
    await user.type(screen.getByLabelText("Nome do projeto"), "Casa{Enter}");
    expect(screen.getByRole("heading", { name: "Casa" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nova tarefa"), "Lavar louça{Enter}");
    expect(screen.getByText(/1 tarefa aberta/)).toBeInTheDocument();

    // busca
    await user.click(screen.getByRole("button", { name: /Todas/ }));
    await user.type(screen.getByLabelText("Buscar tarefas"), "louca");
    expect(screen.getByText("Lavar louça")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Buscar tarefas"));
    await user.type(screen.getByLabelText("Buscar tarefas"), "xyz");
    expect(screen.getByText("Nenhuma tarefa encontrada com esses filtros.")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Buscar tarefas"));

    // rotina todo dia: cria a tarefa de hoje
    await user.click(screen.getByRole("button", { name: "Rotinas" }));
    await user.click(screen.getByRole("button", { name: "Nova rotina" }));
    await user.type(screen.getByLabelText("Título da rotina"), "Beber água");
    await user.click(screen.getByRole("button", { name: "Todo dia" }));
    await user.click(screen.getByRole("button", { name: "Criar rotina" }));
    const routines = screen.getByRole("list", { name: "Rotinas" });
    expect(within(routines).getByText("Beber água")).toBeInTheDocument();
    expect(within(routines).getByText("Todo dia")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Hoje/ }));
    expect(
      within(screen.getByRole("list", { name: "Tarefas" })).getByText("Beber água"),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 de 2 concluídas hoje/)).toBeInTheDocument();

    // estatísticas
    await user.click(screen.getByRole("button", { name: "Estatísticas" }));
    expect(screen.getByText("Concluídas por dia")).toBeInTheDocument();
    expect(screen.getByText("Concluídas hoje").nextSibling).toHaveTextContent("1");
  });
});
