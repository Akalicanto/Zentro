import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { testProfile } from "../fixtures/profile.ts";

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.clock.setFixedTime(new Date("2026-10-20T12:00:00+02:00"));
  let profile = testProfile();
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    (route) => {
      const request = route.request();
      if (new URL(request.url()).pathname !== "/api/state")
        return route.fulfill({ json: { configured: false } });
      if (request.method() === "PUT") {
        profile = request.postDataJSON();
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: profile });
    },
  );
  await page.goto("http://127.0.0.1:5187");
  await page
    .getByRole("heading", { name: "Mi espacio", exact: true })
    .waitFor()
    .catch(async (error) => {
      throw new Error(await page.locator("body").innerText(), { cause: error });
    });
  const panel = page.getByRole("region", {
    name: "Prompt con tus datos financieros",
  });
  const copy = panel.getByRole("button", { name: "Copiar prompt" });
  await copy.click();
  await panel
    .getByRole("status")
    .filter({ hasText: "Prompt copiado." })
    .waitFor();
  await panel.getByText("Vista previa del prompt", { exact: true }).click();
  const preview = panel.getByRole("textbox", {
    name: "Vista previa del prompt financiero",
  });
  const prompt = await preview.inputValue();
  assert.match(prompt, /Mes de referencia: 2026-09/);
  assert.match(prompt, /Ahorro total: 514,00 €/);
  assert.match(prompt, /Capital invertido aportado: 200,00 €/);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(copied.replaceAll("\r\n", "\n"), prompt);
  assert.equal(
    await panel.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
    false,
  );
  await page
    .getByRole("button", { name: "Configuración", exact: true })
    .click();
  const payDay = page.getByRole("combobox", {
    name: "Día de cobro de la nómina",
  });
  assert.equal(await payDay.inputValue(), "31");
  const saved = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/state" &&
      response.request().method() === "PUT" &&
      response.ok(),
  );
  await payDay.selectOption("15");
  await saved;
  assert.equal(profile.salaryPayDay, 15);
  profile.plan.investment = 15432;
  await page.reload();
  await copy.click();
  await panel
    .getByRole("status")
    .filter({ hasText: "Prompt copiado." })
    .waitFor();
  const updatedPrompt = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  assert.match(updatedPrompt, /Inversión mensual prevista: 154,32 €/);
  assert.match(updatedPrompt, /Mes de referencia: 2026-10/);
  assert.doesNotMatch(
    updatedPrompt,
    /Última aportación|Importe repuesto en el mes de referencia/,
  );
  console.log(
    "Prompt financiero OK: vista móvil, copia exacta y actualización tras recargar.",
  );
} finally {
  await browser.close();
}
