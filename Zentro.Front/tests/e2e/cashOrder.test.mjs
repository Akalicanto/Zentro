import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { testProfile } from "../fixtures/profile.ts";
import { cashTotals } from "../../src/domain/index.ts";

let profile = testProfile();
const row = (id, concept, amount) => ({
  id,
  concept,
  amount,
  status: "planned",
  includedInOpening: false,
});
profile.daily.expenses = [
  row("e1", "Alquiler", 50000),
  {
    ...row("old", "Gasto histórico", 100),
    status: "done",
    includedInOpening: true,
  },
  row("e2", "Luz", 4500),
  row("e3", "Internet", 3000),
];
profile.daily.incomes = [
  row("i1", "Nómina", 180000),
  row("i2", "Extra", 20000),
  row("i3", "Venta", 5000),
];
const original = structuredClone(profile);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1100 },
    locale: "es-ES",
  });
  const errors = [];
  let writes = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      if (route.request().url().includes("/api/backups/"))
        return route.fulfill({ json: { configured: false } });
      if (route.request().method() === "PUT") {
        profile = route.request().postDataJSON();
        writes++;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: profile });
    },
  );
  await page.goto("http://127.0.0.1:5187");
  await page
    .locator("#zentro-navigation")
    .getByRole("button", { name: "Día a día", exact: true })
    .click();
  const expenses = page.getByRole("table", {
    name: "Gastos previstos",
    exact: true,
  });
  const incomes = page.getByRole("table", {
    name: "Ingresos previstos",
    exact: true,
  });
  const drag = async (table, name, targetId, shouldAnimate = true) => {
    const handle = table.getByRole("button", {
      name: `Mover ${name}`,
      exact: true,
    });
    await handle.scrollIntoViewIfNeeded();
    const start = await handle.boundingBox();
    const target = await table
      .locator(`tr[data-cash-id="${targetId}"]`)
      .boundingBox();
    await table.evaluate((element) => {
      const recorder = { seen: false, frame: 0 };
      element.__cashMotion = recorder;
      const sample = () => {
        for (const row of element.querySelectorAll("tr[data-cash-id]")) {
          const transform = getComputedStyle(row).transform;
          if (
            transform !== "none" &&
            Math.abs(new DOMMatrixReadOnly(transform).m42) > 0.2
          )
            recorder.seen = true;
        }
        recorder.frame = requestAnimationFrame(sample);
      };
      recorder.frame = requestAnimationFrame(sample);
    });
    await page.mouse.move(
      start.x + start.width / 2,
      start.y + start.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      start.x + start.width / 2,
      target.y + target.height / 2,
      { steps: 12 },
    );
    assert.equal(
      await table.locator('tbody[data-reordering="true"]').count(),
      1,
    );
    const animated = await table.evaluate((element) => {
      cancelAnimationFrame(element.__cashMotion.frame);
      return element.__cashMotion.seen;
    });
    assert.equal(
      animated,
      shouldAnimate,
      shouldAnimate
        ? "Las filas se animan mientras se arrastran"
        : "Respeta la preferencia de movimiento reducido",
    );
    await page.mouse.up();
    await page.waitForFunction(
      () => localStorage.getItem("zentro.v3.pending") === null,
    );
  };
  await drag(expenses, "Alquiler", "e3");
  assert.deepEqual(
    profile.daily.expenses.map((row) => row.id),
    ["e2", "old", "e3", "e1"],
  );
  assert.equal(writes, 1, "Solo guarda al soltar, no durante el arrastre");
  await drag(incomes, "Venta", "i1");
  assert.deepEqual(
    profile.daily.incomes.map((row) => row.id),
    ["i3", "i1", "i2"],
  );
  assert.equal(writes, 2);
  assert.deepEqual(cashTotals(profile), cashTotals(original));
  const beforeCancel = structuredClone(profile);
  const handle = expenses.getByRole("button", {
    name: "Mover Luz",
    exact: true,
  });
  const from = await handle.boundingBox();
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(1500, 100, { steps: 10 });
  await page.mouse.up();
  assert.equal(writes, 2, "Soltar fuera de la tabla cancela sin guardar");
  assert.deepEqual(profile, beforeCancel);
  await page.reload();
  await expenses.waitFor();
  assert.deepEqual(
    await expenses
      .locator("tbody tr[data-cash-id]")
      .evaluateAll((rows) => rows.map((row) => row.dataset.cashId)),
    ["e2", "e3", "e1"],
  );
  await incomes
    .getByRole("button", { name: "Mover Extra", exact: true })
    .focus();
  await incomes
    .getByRole("button", { name: "Mover Extra", exact: true })
    .press("ArrowUp");
  await page.waitForFunction(
    () => localStorage.getItem("zentro.v3.pending") === null,
  );
  assert.deepEqual(
    profile.daily.incomes.map((row) => row.id),
    ["i3", "i2", "i1"],
  );
  assert.equal(writes, 3);
  await expenses
    .locator("..")
    .screenshot({ path: "../checks/cash-order-desktop.png" });
  await page.setViewportSize({ width: 375, height: 844 });
  await expenses
    .locator("..")
    .screenshot({ path: "../checks/cash-order-mobile.png" });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await incomes.waitFor();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await drag(incomes, "Venta", "i1", false);
  assert.equal(writes, 4);
  assert.deepEqual(cashTotals(profile), cashTotals(original));
  assert.deepEqual(errors, []);
  console.log(
    "Orden de filas OK: arrastre en ambas tablas, teclado, cancelar, un guardado por movimiento y persistencia sin cambiar importes.",
  );
} finally {
  await browser.close();
}
