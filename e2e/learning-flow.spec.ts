import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { anatomyMotions } from "../lib/anatomy-motions";

const motionSlugs = Object.keys(anatomyMotions) as Array<keyof typeof anatomyMotions>;

async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const highImpactViolations = results.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious",
  );
  expect(highImpactViolations).toEqual([]);
}

test("dashboard explains the licensed anatomy studio and draft status", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /good morning, learner/i })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /understand the structure behind every movement/i })).toBeVisible();
  await expect(page.locator(".dashboard-hero-visual .anatomy-viewer")).toBeVisible();
  await expect(page.getByRole("link", { name: /explore the movement library/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /open 3d anatomy lab/i }).first()).toBeVisible();
  await expect(page.getByText(/draft status shown clearly/i)).toBeVisible();
  await expect(page.getByText(/not medical advice/i).first()).toBeVisible();
});

test("dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expectNoSeriousAxeViolations(page);
});

test("dark theme dashboard has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectNoSeriousAxeViolations(page);
});

test("movement library has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/library");
  await expectNoSeriousAxeViolations(page);
});

test("anatomy lab has no critical or serious automated accessibility violations", async ({ page }) => {
  await page.goto("/anatomy");
  await expect(page.getByRole("heading", { level: 1, name: /see the structure behind the movement/i })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("keyboard shortcut opens the movement library", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /good morning, learner/i })).toBeVisible();
  // Retry briefly so the shortcut is not pressed before hydration attaches the listener.
  await expect
    .poll(
      async () => {
        await page.keyboard.press("Control+k");
        return page.url();
      },
      { timeout: 15_000, intervals: [400, 800, 1200] },
    )
    .toMatch(/\/library$/);
});

test("movement library searches everyday synonyms", async ({ page }) => {
  await page.goto("/library");
  await page.getByRole("textbox", { name: "Search movement terms" }).fill("palm up");
  await expect(page.getByRole("link", { name: "Open Forearm supination" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Forearm pronation" })).toHaveCount(0);
});

test("movement detail shows a movement-specific anatomical viewer and draft labels", async ({ page }) => {
  await page.goto("/movements/knee-extension");
  await expect(page.getByRole("heading", { level: 1, name: "Knee extension" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: /3D anatomy viewer: knee extension draft illustration/i }),
  ).toBeVisible();
  await expect(page.locator(".anatomy-side")).toHaveCount(0);
  await expect(page.locator(".anatomy-dock")).toBeVisible();
  await expect(page.getByText(/has not been source-checked or reviewed/i)).toBeVisible();
  await expect(page.getByText(/not a measured range of motion/i)).toBeVisible();
  await expect(page.getByText(/draft visual arc/i).first()).toBeVisible();
  await expect(page.getByText(/Z-Anatomy \/ BodyParts3D/).first()).toBeVisible();
  await expect(page.locator('a[href="/licenses/anatomy-license.txt"]').first()).toBeVisible();
});

test("all eight draft terms render with their own motion, draft disclosure and attribution", async ({ request }) => {
  for (const slug of motionSlugs) {
    const motion = anatomyMotions[slug];
    const response = await request.get(`/movements/${slug}`);
    expect(response.status(), `${slug} should render`).toBe(200);
    const html = await response.text();
    expect(html, `${slug} should include its movement-specific draft description`).toContain(motion.description);
    expect(html, `${slug} should carry the draft notice`).toContain("has not been source-checked or reviewed");
    expect(html, `${slug} should disclose the motion limitation`).toContain("not a measured range of motion");
    expect(html, `${slug} should credit the anatomy source`).toContain("Z-Anatomy / BodyParts3D");
    expect(html, `${slug} should link the license file`).toContain("/licenses/anatomy-license.txt");
  }
});

test("detail viewer exposes playable, scrubbable, mode- and view-switchable controls", async ({ page }) => {
  await page.goto("/movements/shoulder-abduction");
  await expect(
    page.getByRole("region", { name: /3D anatomy viewer: shoulder abduction draft illustration/i }),
  ).toBeVisible();
  // A motion starts in the combined bone + muscle layer.
  await expect(page.getByRole("button", { name: "Bones + muscles" })).toHaveAttribute("aria-pressed", "true");

  const timeline = page.getByRole("slider", { name: "Movement timeline" });
  await expect(timeline).toBeVisible();
  await expect(timeline).toHaveValue("0");
  await timeline.evaluate((element) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, "40");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(timeline).toHaveValue("40");

  const play = page.getByRole("button", { name: "Play movement" });
  await play.click();
  const pause = page.getByRole("button", { name: "Pause movement" });
  await expect(pause).toBeVisible();
  await pause.click();
  await expect(page.getByRole("button", { name: "Play movement" })).toBeVisible();

  await page.getByRole("button", { name: "Skeleton", exact: true }).click();
  await expect(page.getByRole("button", { name: "Skeleton", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Side view" }).click();
  await expect(page.getByRole("button", { name: "Side view" })).toHaveAttribute("aria-pressed", "true");

  const compare = page.getByRole("button", { name: /Compare: Shoulder adduction/i });
  await compare.click();
  await expect(compare).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Reverse-phase arc from the abducted position/i).first()).toBeAttached();

  const labelsToggle = page.locator(".stage-icon-button").first();
  const pressedBefore = await labelsToggle.getAttribute("aria-pressed");
  await labelsToggle.click();
  await expect(labelsToggle).not.toHaveAttribute("aria-pressed", pressedBefore ?? "false");
});

test("anatomy lab browses structures, switches modes and focuses a joint", async ({ page }) => {
  await page.goto("/anatomy");
  await expect(page.getByRole("heading", { level: 1, name: /see the structure behind the movement/i })).toBeVisible();
  await expect(page.getByText("151 structures").first()).toBeVisible();
  await expect(page.getByRole("region", { name: /3D anatomy viewer/i })).toBeVisible();

  await page.getByRole("button", { name: "X-ray layers" }).click();
  await expect(page.locator(".anatomy-mode-pill")).toHaveText("Transparent");

  await page.getByPlaceholder("Search 151 structures…").fill("deltoid");
  await page.locator(".anatomy-browser-card .structure-select", { hasText: "Deltoid (left)" }).click();
  await expect(page.locator(".anatomy-selected-card h3")).toHaveText("Deltoid (left)");
  await expect(page.locator(".anatomy-selected-card")).toContainText(/shoulder/i);

  await page.locator(".anatomy-advanced summary").click();
  await page.getByRole("button", { name: "Right knee", exact: true }).click();
  await expect(page.locator(".anatomy-mode-pill")).toHaveText("Joint focus");

  await page.locator(".anatomy-motion-select select").selectOption({ label: "Shoulder flexion" });
  await expect(page.getByRole("slider", { name: "Movement timeline" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Compare: Shoulder extension/i })).toBeVisible();

  const license = await page.request.get("/licenses/anatomy-license.txt");
  expect(license.status()).toBe(200);
  const licenseText = await license.text();
  expect(licenseText).toMatch(/BodyParts3D/);
  expect(licenseText).toMatch(/CC BY-SA/);
});

test("quizzes and viva practice is honestly marked as not yet implemented", async ({ page }) => {
  await page.goto("/quiz-viva");
  await expect(page.getByRole("heading", { level: 1, name: /quizzes & viva practice/i })).toBeVisible();
  await expect(page.getByText(/not implemented yet/i)).toBeVisible();
  await expect(page.getByText(/not yet available/i).first()).toBeVisible();
});

test("guest visits to protected routes redirect to sign in", async ({ page }) => {
  for (const [path, next] of [
    ["/study", "%2Fstudy"],
    ["/flashcards", "%2Fflashcards"],
    ["/tutor", "%2Ftutor"],
    ["/account", "%2Faccount"],
    ["/progress", "%2Fprogress"],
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
  await expect(page.getByRole("link", { name: /forgot password/i })).toBeVisible();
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
  const drawer = page.getByRole("complementary", { name: "Mobile navigation" });
  await expect(drawer).toBeVisible();
  await drawer.getByRole("link", { name: "Movement library" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole("heading", { name: /start with the language of movement/i })).toBeVisible();
});
