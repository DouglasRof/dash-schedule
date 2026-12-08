import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FloatingApp from "@/app/FloatingApp";

describe("FloatingApp", () => {
  it("adiciona tarefas para hoje e mostra o progresso do dia", async () => {
    const user = userEvent.setup();
    render(<FloatingApp />);
    expect(await screen.findByText("Nada para hoje 🎉")).toBeInTheDocument();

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
  });
});
