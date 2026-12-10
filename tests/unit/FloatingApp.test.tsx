import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FloatingApp from "@/app/FloatingApp";
import { appStore } from "@/store/appStore";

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

  it("anotações rápidas: grava sozinho e continua lá ao recolher e reabrir", async () => {
    const user = userEvent.setup();
    render(<FloatingApp />);
    await user.click(screen.getByRole("button", { name: "Abrir tarefas de hoje" }));
    const notes = await screen.findByLabelText("Anotações");
    await user.type(notes, "ligar 3199-0000{Escape}");
    expect(notes).not.toHaveFocus(); // Esc só sai do campo
    expect(screen.getByLabelText("Anotações")).toBeInTheDocument(); // painel continua aberto

    await waitFor(() => expect(appStore.getState().notes).toBe("ligar 3199-0000"));

    await user.click(screen.getByRole("button", { name: "Recolher painel" }));
    await waitFor(() => expect(screen.queryByLabelText("Anotações")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Abrir tarefas de hoje" }));
    expect(await screen.findByLabelText("Anotações")).toHaveValue("ligar 3199-0000");
  });

  it("pomodoro no painel: iniciar, pausar e continuar pelo cabeçalho", async () => {
    const user = userEvent.setup();
    render(<FloatingApp />);
    await user.click(screen.getByRole("button", { name: "Abrir tarefas de hoje" }));
    await user.click(await screen.findByRole("button", { name: "Iniciar Pomodoro (Foco, 25:00)" }));
    expect(appStore.getState().pomodoro.status).toBe("running");

    await user.click(screen.getByRole("button", { name: /^Pausar Pomodoro/ }));
    expect(appStore.getState().pomodoro.status).toBe("paused");
    await user.click(screen.getByRole("button", { name: /^Continuar Pomodoro/ }));
    expect(appStore.getState().pomodoro.status).toBe("running");
    await appStore.getState().resetPomodoro();
  });
});
