import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/app/App";
import { appStore } from "@/store/appStore";

// O store é único no módulo: cada teste começa na tela Hoje
beforeEach(() => appStore.setState({ view: { kind: "today" }, selectedTaskId: null }));

describe("saúde, configurações e atalhos", () => {
  it("horário que já chegou aparece em Hoje; marcou, some; o próximo fica para depois", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Nada para hoje. Aproveite o dia!");

    await user.keyboard("{Control>}5{/Control}");
    expect(screen.getByRole("heading", { name: "Saúde" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Novo hábito/ }));
    await user.click(screen.getByRole("radio", { name: "Água" })); // preenche "Beber água"
    // horários: 00:00 (já chegou) e 23:59 (ainda não)
    for (const t of ["09:00", "14:00", "19:00"]) {
      await user.click(screen.getByRole("button", { name: `Remover ${t}` }));
    }
    const time = screen.getByLabelText("Novo horário");
    for (const t of ["00:00", "23:59"]) {
      await user.clear(time);
      await user.type(time, t);
      await user.click(screen.getByRole("button", { name: "Adicionar" }));
    }
    await user.type(screen.getByLabelText("Dose ou quantidade"), "500 ml");
    await user.click(screen.getByRole("button", { name: "Criar hábito" }));

    const card = within(screen.getByRole("list", { name: "Hábitos de saúde" }));
    expect(card.getByText("Beber água")).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Beber água às 00:00" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await user.keyboard("{Control>}1{/Control}");
    const due = within(screen.getByRole("region", { name: "Saúde agora" }));
    expect(due.getByText("Beber água")).toBeInTheDocument();
    expect(due.getByText("Próximo: Beber água às 23:59")).toBeInTheDocument();

    await user.click(due.getByRole("checkbox", { name: "Feito: Beber água das 00:00" }));
    expect(due.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(due.getByText("Próximo: Beber água às 23:59")).toBeInTheDocument();
  });

  it("tema escolhido nas configurações vale na hora", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Hoje" });
    await user.keyboard("{Control>},{/Control}");
    expect(screen.getByRole("heading", { name: "Configurações" })).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
    await user.click(screen.getByRole("radio", { name: "Claro" }));
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("setas navegam, Espaço conclui e ? mostra os atalhos", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Hoje" });
    for (const title of ["Primeira", "Segunda"]) {
      await user.type(screen.getByLabelText("Nova tarefa"), `${title}{Enter}`);
    }
    await user.keyboard("{Escape}"); // sai do campo
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("complementary", { name: "Detalhes da tarefa" })).toHaveTextContent(
      "Segunda",
    );

    await user.keyboard(" ");
    expect(screen.getByRole("checkbox", { name: 'Reabrir "Segunda"' })).toBeChecked();

    await user.keyboard("?");
    expect(screen.getByRole("dialog", { name: "Atalhos de teclado" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
