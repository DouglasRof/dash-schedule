import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/app/App";

describe("pomodoro na interface", () => {
  it("cronômetro da barra lateral e 'Focar nesta tarefa'", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Hoje" });

    const widget = within(screen.getByRole("region", { name: "Pomodoro" }));
    expect(widget.getByText("25:00")).toBeInTheDocument();
    expect(widget.getByText("🍅 0")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Nova tarefa"), "Estudar Rust{Enter}");
    await user.click(screen.getByText("Estudar Rust"));
    await user.click(screen.getByRole("button", { name: "Focar nesta tarefa (Pomodoro)" }));

    expect(widget.getByText("Foco · Estudar Rust")).toBeInTheDocument();
    expect(widget.getByRole("button", { name: "Pausar Pomodoro" })).toBeInTheDocument();
    expect(screen.getByText("Em foco")).toBeInTheDocument();

    await user.click(widget.getByRole("button", { name: "Pausar Pomodoro" }));
    expect(widget.getByRole("button", { name: "Continuar Pomodoro" })).toBeInTheDocument();

    await user.click(widget.getByRole("button", { name: "Pular fase" }));
    expect(widget.getByText("Pausa curta")).toBeInTheDocument();
    await user.click(widget.getByRole("button", { name: "Reiniciar Pomodoro" }));
    expect(widget.getByText("25:00")).toBeInTheDocument();
  });
});
