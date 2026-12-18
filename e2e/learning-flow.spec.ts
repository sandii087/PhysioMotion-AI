import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const conceptPreviews = [
  ["shoulder-abduction", "Arm away from the body"],
  ["shoulder-flexion", "Arm forward and up"],
  ["elbow-flexion", "Forearm toward upper arm"],
  ["forearm-pronation", "Palm marker turning down"],
  ["forearm-supination", "Palm marker turning up"],
  ["hip-flexion", "Thigh forward at the hip"],
  ["knee-extension", "Lower leg straightening"],
  ["ankle-dorsiflexion", "Toes toward the shin"],
] as const;

async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const highImpactViolations = results.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious",
  );
  expect(highImpactViolations).toEqual([]);
}

test("dashboard explains the local learning preview", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /good morning, learner/i })).toBeVisible();
  await expect(page.locator(".preview-badge")).toBeVisible();
  await expect(page.getByText(/not medical advice/i).first()).toBeVisible();
});

test("dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expectNoSeriousAxeViolations(page);
});

test("dark theme dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expectNoSeriousAxeViolations(page);
});

test("movement library has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/library");
  await expectNoSeriousAxeViolations(page);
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

test("detail page shows a movement-specific conceptual preview with draft labels", async ({ page }) => {
  await page.goto("/movements/knee-extension");
  await expect(page.getByRole("heading", { name: "Knee extension" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Conceptual preview: Knee extension" })).toBeVisible();
  await expect(page.locator(".viewer-motion-note")).toContainText("Lower leg straightening");
  await expect(page.getByRole("heading", { name: "No movement-specific 3D demo yet" })).toHaveCount(0);
  await expect(page.getByText(/not been source-checked/i)).toBeVisible();
  await expect(page.getByText(/not an anatomical model/i)).toBeVisible();
});

test("all eight draft terms render their own conceptual preview labels", async ({ request }) => {
  for (const [slug, label] of conceptPreviews) {
    const response = await request.get(`/movements/${slug}`);
    expect(response.status(), `${slug} should render`).toBe(200);
    const html = await response.text();
    expect(html, `${slug} should include its motion label`).toContain(label);
    expect(html, `${slug} should carry the draft disclosure`).toContain("not been source-checked");
    expect(html, `${slug} should keep the viewer disclaimer`).toContain("no validated anatomy asset");
  }
});

test("concept viewer exposes playable, scrubbable, view-switchable controls", async ({ page }) => {
  await page.goto("/movements/shoulder-abduction");
  await expect(page.getByRole("region", { name: "Conceptual preview: Shoulder abduction" })).toBeVisible();
  await expect(page.getByText("Conceptual joint preview")).toBeVisible();
  await expect(page.locator(".viewer-motion-note")).toContainText("Arm away from the body");

  const timeline = page.getByRole("slider", { name: "Illustration timeline" });
  await expect(timeline).toBeVisible();
  await page.getByRole("button", { name: "Play illustration" }).click();
  await expect.poll(async () => Number(await timeline.inputValue())).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Side", exact: true }).click();
  await expect(page.getByRole("button", { name: "Side", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/no validated anatomy asset/i)).toBeVisible();
});

test("guest visits to practice routes redirect to sign in", async ({ page }) => {
  for (const [path, next] of [
    ["/study", "%2Fstudy"],
    ["/flashcards", "%2Fflashcards"],
    ["/tutor", "%2Ftutor"],
    ["/account", "%2Faccount"],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${next}$`));
    await expect(page.getByRole("heading", { level: 1, name: /continue your learning/i })).toBeVisible();
  }
});

test("login page presents sign-in form without serious accessibility violations", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: /continue your learning/i })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /create an account/i })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("register page presents account creation form without serious accessibility violations", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1, name: /start with a clearer picture/i })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /display name/i })).toBeVisible();
  await expect(page.getByLabel("Confirm password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /create account/i })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("failed or incomplete auth callbacks return to login with an error", async ({ page }) => {
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/login\?error=auth_callback_failed$/);
  await expect(page.locator(".form-message-error[role='alert']")).toContainText(/could not be verified/i);
});

test("AI chat and learning-event APIs reject unauthenticated requests", async ({ request }) => {
  const chat = await request.post("/api/ai/chat", {
    data: {
      provider: "gemini",
      messages: [{ role: "user", content: "Explain shoulder abduction." }],
    },
  });
  expect(chat.status()).toBe(401);
  const chatBody = (await chat.json()) as { error?: string };
  expect(chatBody.error).toMatch(/sign in/i);

  const event = await request.post("/api/learning-events", {
    data: { movementSlug: "shoulder-abduction", eventType: "view" },
  });
  expect(event.status()).toBe(401);
  const eventBody = (await event.json()) as { error?: string };
  expect(eventBody.error).toMatch(/sign in/i);
});

test("mobile navigation opens and routes to the movement library", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile navigation is specific to the mobile viewport.");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Movement library" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole("heading", { name: /start with the language of movement/i })).toBeVisible();
});
