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
  const profile = testProfile();
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    (route) =>
      route.fulfill({
        json:
          new URL(route.request().url()).pathname === "/api/state"
            ? profile
            : { configured: false },
      }),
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
  profile.plan.investment = 15432;
  await page.reload();
  await copy.click();
  await panel
    .getByRole("status")
    .filter({ hasText: "Prompt copiado." })
    .waitFor();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /Inversión mensual prevista: 154,32 €/,
  );
  console.log(
    "Prompt financiero OK: vista móvil, copia exacta y actualización tras recargar.",
  );
} finally {
  await browser.close();
}
