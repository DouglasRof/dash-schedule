import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page, name: string | RegExp) =>
  page.getByRole("navigation").getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();
});

test("criar tarefa, montar checklist e concluir", async ({ page }) => {
  await page.getByLabel("Nova tarefa").fill("Enviar relatório");
  await page.keyboard.press("Enter");
  const list = page.getByRole("list", { name: "Tarefas" });
  await list.getByText("Enviar relatório").click();

  const detail = page.getByRole("complementary", { name: "Detalhes da tarefa" });
  for (const item of ["Juntar dados", "Revisar"]) {
    await detail.getByLabel("Novo item do checklist").fill(item);
    await detail.getByLabel("Novo item do checklist").press("Enter");
  }
  await detail.getByRole("checkbox", { name: "Juntar dados" }).click();
  await expect(list.getByText("1/2")).toBeVisible();

  await list.getByRole("checkbox", { name: 'Concluir "Enviar relatório"' }).click();
  await expect(page.getByRole("progressbar", { name: "Progresso do dia" })).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await expect(page.getByText("1 de 1 concluídas hoje")).toBeVisible();
});

test("rotina de todo dia aparece em Hoje", async ({ page }) => {
  await nav(page, "Rotinas").click();
  await page.getByRole("button", { name: "Nova rotina" }).click();
  await page.getByLabel("Título da rotina").fill("Ler e-mails");
  await page.getByRole("button", { name: "Todo dia" }).click();
  await page.getByRole("button", { name: "Criar rotina" }).click();
  await expect(page.getByRole("list", { name: "Rotinas" }).getByText("Ler e-mails")).toBeVisible();

  await nav(page, /Hoje/).click();
  await expect(page.getByRole("list", { name: "Tarefas" }).getByText("Ler e-mails")).toBeVisible();
});

test("saúde: o hábito aparece como tarefa e dá para marcar", async ({ page }) => {
  await page.keyboard.press("Control+5");
  await page.getByRole("button", { name: /Novo hábito/ }).click();
  await page.getByRole("radio", { name: "Água" }).click();
  await page.getByRole("button", { name: "1 vez ao dia" }).click();
  await page.getByRole("button", { name: "Criar hábito" }).click();

  await page.keyboard.press("Control+1");
  const health = page.getByRole("list", { name: "Saúde agora" });
  await health.getByRole("checkbox", { name: /^Feito: Beber água/ }).click();
  await expect(health.getByRole("checkbox", { name: /^Desfazer: Beber água/ })).toBeChecked();
});

test("colar uma lista no campo de nova tarefa importa com prévia", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate(() =>
    navigator.clipboard.writeText("# Mercado\n- [ ] Comprar pão #casa\n- [ ] Comprar café !alta"),
  );
  await page.getByLabel("Nova tarefa").focus();
  await page.keyboard.press("Control+V");

  await expect(page.getByRole("heading", { name: "Importar e exportar" })).toBeVisible();
  await page.getByRole("button", { name: "Importar 2 tarefa(s)" }).click();
  await expect(page.getByRole("status")).toContainText(
    "2 tarefas importadas, 1 projeto criado, 1 tag criada.",
  );
  await expect(page.getByRole("navigation")).toContainText("Mercado");
});

test("tema escuro e atalhos de teclado", async ({ page }) => {
  await page.keyboard.press("Control+,");
  await page.getByRole("radio", { name: "Escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.keyboard.press("Control+1");
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Atalhos de teclado" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("modo flutuante: a ilha abre o painel e Esc recolhe", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 500 });
  await page.goto("/?floating");
  const island = page.getByRole("button", { name: "Abrir tarefas de hoje" });
  await island.click();
  await page.getByLabel("Nova tarefa").fill("Alongar");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("list", { name: "Tarefas de hoje" }).getByText("Alongar"),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("list", { name: "Tarefas de hoje" })).toBeHidden();
  await expect(island).toBeVisible();
});
