import { setCell } from "./inlineEditHelpers.mjs";
import { chromium, expect } from "@playwright/test";
import { addMonth, currentMonth } from "../../src/domain/index.ts";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { testProfile } from "../fixtures/profile.ts";

let state = testProfile();
const thisMonth = currentMonth();
const previousMonth = addMonth(thisMonth, -1);
state.plan.start = previousMonth;
state.plan.horizon = addMonth(thisMonth, 4);
state.internalDebt.schedule.push({ month: previousMonth, amount: 8000 });
state.savings = [
  ...state.savings.filter((row) => row.month !== thisMonth),
  {
    month: thisMonth,
    goal: state.plan.saving,
    actual: null,
    repayment: 0,
    withdrawal: 1500,
    settledWithdrawal: 1500,
    approximation: null,
  },
];
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    locale: "es-ES",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/state", async (route) => {
    if (route.request().method() === "PUT") {
      state = route.request().postDataJSON();
      await route.fulfill({ status: 204 });
    } else await route.fulfill({ json: state });
  });
  await page.goto("http://127.0.0.1:5187");
  await page
    .getByRole("heading", { name: "Mi espacio", exact: true })
    .waitFor();
  assert.equal(
    await page
      .locator("footer, .workspace, .breadcrumb, .nav-dot, aside .eyebrow")
      .count(),
    0,
  );
  await page.getByRole("button", { name: "Contraer navegación" }).click();
  await expect(page.locator("aside")).toHaveCSS("width", "82px");
  await page.getByRole("button", { name: "Expandir navegación" }).click();
  await expect(page.locator(".app > main")).toHaveCSS("margin-left", "240px");
  assert.equal(
    await page
      .getByRole("button", { name: "Minimizar barra superior" })
      .count(),
    0,
  );
  await expect(page.locator("header")).toHaveCSS("height", "79px");
  await page
    .locator("nav")
    .getByRole("button", { name: "Ahorros", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Año del historial" }),
  ).toHaveValue(currentMonth().slice(0, 4));
  await page
    .getByRole("combobox", { name: "Año del historial" })
    .selectOption("all");
  await page
    .locator("nav")
    .getByRole("button", { name: "Inversión", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Año del historial" }),
  ).toHaveValue(currentMonth().slice(0, 4));
  await page
    .locator("nav")
    .getByRole("button", { name: "Ahorros", exact: true })
    .click();
  const interestAction = await page
    .getByRole("button", { name: "Actualizar intereses", exact: true })
    .boundingBox();
  const interestCard = await page
    .locator(".metric")
    .filter({
      has: page.getByRole("button", {
        name: "Actualizar intereses",
        exact: true,
      }),
    })
    .boundingBox();
  assert.ok(
    interestAction.x + interestAction.width >
      interestCard.x + interestCard.width - 30,
  );
  const historyCurrentMonth = page.locator('tr[aria-current="date"]');
  await expect(
    historyCurrentMonth.locator(".history-forecast-value").first(),
  ).toContainText(/120,00/);
  await page.getByRole("tab", { name: "Deuda interna" }).click();
  assert.equal(
    await page.getByRole("heading", { name: "Pagos realizados" }).count(),
    0,
  );
  const debtRow = page.locator(".debt-table-panel tbody tr").first();
  await setCell(
    page,
    "Concepto deuda interna " + state.internalDebt.items[0].concept,
    "Viaje editado",
  );
  await page
    .getByRole("button", { name: "Retirado Viaje editado", exact: true })
    .click();
  await page.getByLabel("Retirado Viaje editado", { exact: true }).fill("10");
  await page
    .getByLabel("Retirado Viaje editado", { exact: true })
    .press("Enter");
  await page.getByRole("alert").waitFor();
  await page.getByLabel("Retirado Viaje editado", { exact: true }).fill("100");
  await page
    .getByLabel("Retirado Viaje editado", { exact: true })
    .press("Enter");
  await page
    .getByRole("button", { name: "Retirado Viaje editado", exact: true })
    .waitFor();
  assert.ok((await debtRow.innerText()).includes("80,00"));
  const firstMonth = page.locator(".distribution-panel tbody tr").first();
  await expect(
    page.getByRole("button", {
      name: `Editar distribución ${previousMonth}`,
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    firstMonth.getByRole("button", {
      name: `Reposición ${thisMonth}`,
      exact: true,
    }),
  ).toHaveText(/30,00/);
  await expect(firstMonth.locator(".forecast-total")).toHaveText(/150,00/);
  const scheduleLabel = await firstMonth
    .locator(".inline-edit-value")
    .getAttribute("aria-label");
  await setCell(page, scheduleLabel, "25");
  assert.ok((await firstMonth.innerText()).includes("25,00"));
  await expect(firstMonth.locator(".forecast-total")).toHaveText(/145,00/);
  await setCell(page, scheduleLabel, "0");
  await expect(
    page.getByRole("button", { name: scheduleLabel, exact: true }),
  ).toHaveCount(0);
  await expect(
    firstMonth.getByRole("button", {
      name: `Reposición ${addMonth(thisMonth, 1)}`,
      exact: true,
    }),
  ).toHaveText(/30,00/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: path.join(os.tmpdir(), "zentro-debt-desktop.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Modo oscuro" }).click();
  assert.equal(
    await page
      .locator("header")
      .getByRole("button", { name: "Modo claro" })
      .count(),
    1,
  );
  await page.waitForTimeout(250);
  await expect(page.locator(".app > main")).toHaveCSS("margin-left", "240px");
  await page.screenshot({
    path: path.join(os.tmpdir(), "zentro-debt-dark.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Modo claro" }).click();
  await page.waitForTimeout(250);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: path.join(os.tmpdir(), "zentro-debt-mobile.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Borrar Viaje editado", exact: true })
    .click();
  const deleteDialog = page.getByRole("dialog");
  const title = deleteDialog.getByRole("heading", {
    name: "Borrar deuda interna",
  });
  await title.click();
  await expect(deleteDialog).toBeVisible();
  const bounds = await title.boundingBox();
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(4, 4);
  await page.mouse.up();
  await expect(deleteDialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(deleteDialog).toHaveCount(0);
  assert.equal(await page.locator(".debt-table-panel tbody tr").count(), 1);
  await page
    .getByRole("button", { name: "Borrar Viaje editado", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Borrar deuda", exact: true })
    .click();
  await page.locator(".debt-table-panel .empty").waitFor();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Año del historial" }),
  ).toHaveValue(currentMonth().slice(0, 4));
  await page.getByRole("tab", { name: "Deuda interna" }).click();
  await page.locator(".debt-table-panel .empty").waitFor();
  assert.equal(state.internalDebt.items.length, 0);
  assert.equal(state.internalDebt.payments.length, 0);
  state.internalDebt.items.push({
    id: "settled",
    date: "2026-10-01",
    concept: "Viaje saldado",
    amount: 2000,
    source: "work",
    historical: true,
  });
  state.internalDebt.payments.push({
    id: "settled-payment",
    date: "2026-10-02",
    amount: 2000,
    historical: true,
    allocations: [{ item: "settled", amount: 2000 }],
  });
  await page.reload();
  await page.getByRole("tab", { name: "Deuda interna" }).click();
  const finalize = page.getByRole("button", {
    name: "Finalizar Viaje saldado",
    exact: true,
  });
  await expect(finalize).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Borrar Viaje saldado", exact: true }),
  ).toHaveCount(0);
  await finalize.click();
  await page.locator(".debt-table-panel .empty").waitFor();
  await expect.poll(() => state.internalDebt.items.length).toBe(0);
  assert.equal(state.internalDebt.payments.length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "Debt tables: editing, validation, redistribution, deletion, persistence and mobile layout passed.",
  );
} finally {
  await browser.close();
}
