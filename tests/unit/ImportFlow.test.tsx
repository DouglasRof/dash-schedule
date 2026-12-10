import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/app/App";

describe("importação", () => {
  it("colar várias linhas no campo de nova tarefa abre a prévia; importa as marcadas", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Nada para hoje. Aproveite o dia!");

    // tarefa que já existe: aparece como duplicada e vem desmarcada
    await user.type(screen.getByLabelText("Nova tarefa"), "Comprar pão{Enter}");

    await user.click(screen.getByLabelText("Nova tarefa"));
    await user.paste(
      "# Casa\n- [ ] Pagar luz #contas !alta\n  - [ ] Pegar boleto\nComprar pão @hoje\nLigar para o banco",
    );

    expect(screen.getByRole("heading", { name: "Importar e exportar" })).toBeInTheDocument();
    expect(screen.getByText(/3 tarefa\(s\) encontrada\(s\)/)).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByText("já existe")).toBeInTheDocument();
    expect(
      within(table).getByRole("checkbox", { name: 'Importar "Comprar pão"' }),
    ).not.toBeChecked();

    // desmarca "Ligar para o banco" e importa só "Pagar luz"
    await user.click(
      within(table).getByRole("checkbox", { name: 'Importar "Ligar para o banco"' }),
    );
    await user.click(screen.getByRole("button", { name: "Importar 1 tarefa(s)" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "1 tarefa importada, 1 projeto criado, 1 tag criada.",
    );
    await user.click(screen.getByRole("button", { name: "Ver tarefas" }));
    const list = screen.getByRole("list", { name: "Tarefas" });
    expect(within(list).getByText("Pagar luz")).toBeInTheDocument();
    expect(within(list).getByText("0/1")).toBeInTheDocument(); // checklist
    expect(within(list).getByText("#contas")).toBeInTheDocument();
    expect(within(list).queryByText("Ligar para o banco")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation").textContent).toContain("Casa");
  });
});
