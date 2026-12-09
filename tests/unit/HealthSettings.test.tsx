import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/app/App";
import { appStore } from "@/store/appStore";

// O store é único no módulo: cada teste começa na tela Hoje
beforeEach(() => appStore.setState({ view: { kind: "today" }, selectedTaskId: null }));
afterEach(() => vi.useRealTimers());

describe("saúde, configurações e atalhos", () => {
  it("água às 09:00 e 14:00: às 08:45 já dá para marcar; depois das 11:30 aparece a da tarde", async () => {
    // Só o relógio é falso (os timers continuam reais, para o userEvent)
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 8, 45));
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await screen.findByRole("heading", { name: "Hoje" });

    await user.keyboard("{Control>}5{/Control}");
    expect(screen.getByRole("heading", { name: "Saúde" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Novo hábito/ }));
    await user.click(screen.getByRole("radio", { name: "Água" })); // preenche "Beber água"
    await user.click(screen.getByRole("button", { name: "12 em 12 h" })); // 08:00 e 20:00
    for (const t of ["08:00", "20:00"]) {
      await user.click(screen.getByRole("button", { name: `Remover ${t}` }));
    }
    const time = screen.getByLabelText("Novo horário");
    for (const t of ["09:00", "14:00"]) {
      await user.clear(time);
      await user.type(time, t);
      await user.click(screen.getByRole("button", { name: "Adicionar" }));
    }
    await user.type(screen.getByLabelText("Dose ou quantidade"), "500 ml");
    await user.click(screen.getByRole("button", { name: "Criar hábito" }));
    expect(
      within(screen.getByRole("list", { name: "Hábitos de saúde" })).getByText("Beber água"),
    ).toBeInTheDocument();

    // Em Hoje, às 08:45: a tarefa das 09:00 já está lá
    await user.keyboard("{Control>}1{/Control}");
    let health = within(screen.getByRole("list", { name: "Saúde agora" }));
    await user.click(health.getByRole("checkbox", { name: "Feito: Beber água das 09:00" }));
    expect(health.getByRole("checkbox", { name: "Desfazer: Beber água das 09:00" })).toBeChecked();
    unmount();

    // 12:30: passou do meio do caminho (11:30), aparece a da tarde
    vi.setSystemTime(new Date(2026, 11, 9, 12, 30));
    render(<App />);
    health = within(await screen.findByRole("list", { name: "Saúde agora" }));
    expect(health.getByRole("checkbox", { name: "Feito: Beber água das 14:00" })).not.toBeChecked();
    expect(health.queryByText(/09:00/)).not.toBeInTheDocument();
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
