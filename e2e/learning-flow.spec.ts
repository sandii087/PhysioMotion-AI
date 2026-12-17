import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("dashboard explains the local learning preview", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /good morning, learner/i })).toBeVisible();
  await expect(page.locator(".preview-badge")).toBeVisible();
  await expect(page.getByText(/not medical advice/i).first()).toBeVisible();
});

test("dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  const highImpactViolations = results.violations.filter((violation) =>
    violation.impact === "critical" || violation.impact === "serious",
  );
  expect(highImpactViolations).toEqual([]);
});

test("dark theme dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  const results = await new AxeBuilder({ page }).analyze();
  const highImpactViolations = results.violations.filter((violation) =>
    violation.impact === "critical" || violation.impact === "serious",
  );
  expect(highImpactViolations).toEqual([]);
});

test("movement library has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/library");
  const results = await new AxeBuilder({ page }).analyze();
  const highImpactViolations = results.violations.filter((violation) =>
    violation.impact === "critical" || violation.impact === "serious",
  );
  expect(highImpactViolations).toEqual([]);
});

test("keyboard shortcut opens the movement library", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await expect(page).toHaveURL(/\/library$/);
});

test("movement library searches everyday synonyms", async ({ page }) => {
  await page.goto("/library");
  await page.getByRole("textbox", { name: "Search movement terms" }).fill("palm up");
  await expect(page.getByRole("link", { name: "Open Forearm supination" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Forearm pronation" })).toHaveCount(0);
});

test("detail page states when a reviewed animation is unavailable", async ({ page }) => {
  await page.goto("/movements/knee-extension");
  await expect(page.getByRole("heading", { name: "Knee extension" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No movement-specific 3D demo yet" })).toBeVisible();
  await expect(page.getByText(/not been source-checked/i)).toBeVisible();
});

test("concept viewer exposes playable, scrubbable controls", async ({ page }) => {
  await page.goto("/movements/shoulder-abduction");
  await expect(page.getByRole("region", { name: "Conceptual shoulder movement preview" })).toBeVisible();
  await expect(page.getByText("Conceptual joint preview")).toBeVisible();
  const timeline = page.getByRole("slider", { name: "Illustration timeline" });
  await expect(timeline).toBeVisible();
  await page.getByRole("button", { name: "Play illustration" }).click();
  await expect.poll(async () => Number(await timeline.inputValue())).toBeGreaterThan(0);
  await expect(page.getByText(/no validated anatomy asset/i)).toBeVisible();
});

test("mobile navigation opens and routes to the movement library", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile navigation is specific to the mobile viewport.");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Movement library" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole("heading", { name: /start with the language of movement/i })).toBeVisible();
});
