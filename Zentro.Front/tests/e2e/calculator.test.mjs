import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { testProfile } from "../fixtures/profile.ts";

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "es-ES",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [];
  let writes = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      if (route.request().method() !== "GET") writes++;
      return route.fulfill({
        json: route.request().url().includes("/api/backups/")
          ? { configured: false, shouldPrompt: false }
          : testProfile(),
      });
    },
  );
  await page.goto("http://127.0.0.1:5187");
  const launcher = page.getByRole("button", {
    name: "Abrir calculadora",
    exact: true,
  });
  const calculator = page.getByRole("region", {
    name: "Calculadora flotante",
    exact: true,
  });
  await launcher.click();
  const input = calculator.getByLabel("Operación de la calculadora", {
    exact: true,
  });
  await input.fill("(12,5+7,5)×3");
  await input.press("Enter");
  assert.equal(await input.inputValue(), "60");
  await calculator
    .locator(".calculator-display-actions")
    .getByRole("button", { name: "Copiar resultado", exact: true })
    .click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "60");
  for (const name of [
    "Día a día",
    "Ahorros",
    "Inversión",
    "Deudas",
    "Mi espacio",
  ]) {
    await page
      .locator("#zentro-navigation")
      .getByRole("button", { name, exact: true })
      .click();
    assert.equal(await input.inputValue(), "60", name);
  }
  await calculator.screenshot({ path: "../checks/calculator-desktop.png" });
  const handle = calculator.getByRole("button", {
    name: "Minimizar calculadora desde la cabecera",
    exact: true,
  });
  await handle.getByText("Calculadora", { exact: false }).click();
  await launcher.waitFor();
  await launcher.click();
  assert.equal(await input.inputValue(), "60");
  const beforeMove = await calculator.boundingBox();
  const grip = await handle.boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 550, 100, { steps: 12 });
  await page.mouse.up();
  const moved = await calculator.boundingBox();
  assert.ok(
    moved.x > beforeMove.x + 400,
    "Se puede arrastrar la calculadora fuera del lateral",
  );
  assert.ok(moved.y < beforeMove.y - 100);
  await calculator.screenshot({ path: "../checks/calculator-movable.png" });
  await calculator
    .getByRole("button", { name: "Minimizar calculadora", exact: true })
    .click();
  await launcher.waitFor();
  const storedLauncher = await launcher.boundingBox();
  assert.ok(
    storedLauncher.x < 30 && storedLauncher.y > 900,
    "Al guardar, el botón vuelve a abajo a la izquierda",
  );
  await page.reload();
  await launcher.waitFor();
  assert.equal(await calculator.count(), 0);
  await launcher.click();
  assert.equal(await input.inputValue(), "60");
  const restoredPosition = await calculator.boundingBox();
  assert.ok(
    Math.abs(restoredPosition.x - moved.x) < 2 &&
      Math.abs(restoredPosition.y - moved.y) < 2,
    "Conserva la posición al volver a abrir",
  );
  await handle.focus();
  await handle.press("ArrowRight");
  const keyboardPosition = await calculator.boundingBox();
  assert.ok(
    Math.abs(keyboardPosition.x - restoredPosition.x - 10) < 2,
    "También se puede mover con el teclado",
  );
  const dragPart = async (part, dx, dy) => {
    const bounds = await part.boundingBox();
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      bounds.x + bounds.width / 2 + dx,
      bounds.y + bounds.height / 2 + dy,
      { steps: 12 },
    );
    await page.mouse.up();
  };
  const resize = (corner, dx, dy) =>
    dragPart(calculator.locator(`[data-resize-corner="${corner}"]`), dx, dy);
  const beforeResize = await calculator.boundingBox();
  await resize("se", 100, 80);
  const larger = await calculator.boundingBox();
  assert.ok(
    larger.width > beforeResize.width + 90 &&
      larger.height > beforeResize.height + 70,
  );
  await calculator.screenshot({ path: "../checks/calculator-large.png" });
  await resize("nw", -40, -30);
  const northWest = await calculator.boundingBox();
  assert.ok(
    Math.abs(northWest.x + northWest.width - larger.x - larger.width) < 2,
  );
  assert.ok(
    Math.abs(northWest.y + northWest.height - larger.y - larger.height) < 2,
  );
  await resize("ne", 40, -20);
  const northEast = await calculator.boundingBox();
  assert.ok(
    northEast.width > northWest.width + 30 && northEast.y < northWest.y,
  );
  await resize("sw", 30, -60);
  const southWest = await calculator.boundingBox();
  assert.ok(
    southWest.width < northEast.width - 20 &&
      southWest.height < northEast.height - 50,
  );
  await resize("se", -1000, -1000);
  const smaller = await calculator.boundingBox();
  assert.equal(Math.round(smaller.width), 240);
  assert.equal(Math.round(smaller.height), 360);
  await calculator.screenshot({ path: "../checks/calculator-small.png" });
  await dragPart(
    calculator.getByRole("button", { name: "5", exact: true }),
    80,
    30,
  );
  const movedFromKey = await calculator.boundingBox();
  assert.ok(movedFromKey.x > smaller.x + 70, "Se puede coger desde las teclas");
  assert.equal(
    await input.inputValue(),
    "60",
    "Arrastrar una tecla no introduce números",
  );
  await dragPart(calculator.locator(".calculator-display"), -50, 20);
  const movedFromDisplay = await calculator.boundingBox();
  assert.ok(
    movedFromDisplay.x < movedFromKey.x - 40,
    "Se puede coger desde la pantalla",
  );
  assert.equal(await input.inputValue(), "60");
  await page.reload();
  await calculator.waitFor();
  const rememberedSize = await calculator.boundingBox();
  assert.equal(Math.round(rememberedSize.width), 240);
  assert.equal(Math.round(rememberedSize.height), 360);
  assert.ok(Math.abs(rememberedSize.x - movedFromDisplay.x) < 2);
  await calculator
    .getByRole("button", { name: "Borrar todo", exact: true })
    .click();
  for (const key of ["7", "Sumar", "8", "Calcular resultado"])
    await calculator.getByRole("button", { name: key, exact: true }).click();
  assert.equal(await input.inputValue(), "15");
  await input.fill("1÷0");
  await input.press("Enter");
  await calculator.getByRole("alert").waitFor();
  await input.fill("0,1+0,2");
  await input.press("Enter");
  assert.equal(await input.inputValue(), "0,3");
  await page.reload();
  await calculator.waitFor();
  assert.equal(await input.inputValue(), "0,3");
  await page.getByRole("button", { name: "Modo oscuro", exact: true }).click();
  await calculator.screenshot({ path: "../checks/calculator-dark.png" });
  await page.setViewportSize({ width: 375, height: 844 });
  await page.waitForFunction(() => {
    const bounds = document
      .querySelector(".calculator-panel")
      .getBoundingClientRect();
    return (
      bounds.left >= 0 &&
      bounds.top >= 0 &&
      bounds.right <= innerWidth &&
      bounds.bottom <= innerHeight
    );
  });
  await calculator.screenshot({ path: "../checks/calculator-mobile.png" });
  assert.equal(
    await calculator.evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await input.press("Escape");
  await launcher.waitFor();
  await page
    .locator(".mobile-navigation")
    .getByRole("button", { name: "Ahorros", exact: true })
    .click();
  await launcher.click();
  assert.equal(await input.inputValue(), "0,3");
  await handle.focus();
  await handle.press("Home");
  const reset = await calculator.boundingBox();
  assert.ok(
    reset.x < 20 && Math.abs(reset.y + reset.height - 744) < 3,
    "Inicio devuelve la calculadora a la esquina predeterminada",
  );
  assert.equal(
    writes,
    0,
    "La calculadora no escribe ni envía datos financieros",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Calculadora OK: operaciones, teclado, copiar, navegación, guardar, recarga, tema oscuro y móvil sin modificar datos.",
  );
} finally {
  await browser.close();
}
