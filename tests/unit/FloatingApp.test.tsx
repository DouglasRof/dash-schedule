import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FloatingApp from "@/app/FloatingApp";

describe("FloatingApp", () => {
  it("começa como ilha e expande no painel ao clicar", async () => {
    const user = userEvent.setup();
    render(<FloatingApp />);
    await user.click(screen.getByRole("button", { name: "Abrir tarefas de hoje" }));
    expect(await screen.findByText("Nada para hoje 🎉")).toBeInTheDocument();
    await screen.findByRole("button", { name: "Recolher painel" });

    await user.type(screen.getByLabelText("Nova tarefa"), "Beber água{Enter}");
    await user.type(screen.getByLabelText("Nova tarefa"), "Alongar{Enter}");
    const list = screen.getByRole("list", { name: "Tarefas de hoje" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("0/2")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: 'Concluir "Alongar"' }));
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progresso do dia" })).toHaveAttribute(
      "aria-valuenow",
      "50",
    );

    // Esc recolhe de volta para a ilha (após a animação), com 1 pendente no indicador
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByLabelText("Tarefas de hoje")).not.toBeInTheDocument());
    const island = screen.getByRole("button", { name: "Abrir tarefas de hoje" });
    expect(within(island).getByText("1")).toBeInTheDocument();

    // O X também recolhe (não sai do modo flutuante)
    await user.click(island);
    await user.click(await screen.findByRole("button", { name: "Recolher painel" }));
    await waitFor(() => expect(screen.queryByLabelText("Tarefas de hoje")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Abrir tarefas de hoje" })).toBeInTheDocument();
  });
});
