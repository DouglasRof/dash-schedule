import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import App from "@/app/App";

vi.mock("@/services/app", () => ({
  getAppInfo: vi.fn().mockResolvedValue({ name: "Task App", version: "0.1.0" }),
}));

describe("App", () => {
  it("renderiza o título", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Task App" })).toBeInTheDocument();
  });

  it("mostra a versão vinda do backend", async () => {
    render(<App />);
    expect(await screen.findByText("v0.1.0")).toBeInTheDocument();
  });
});
