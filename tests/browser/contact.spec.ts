import { expect, test } from "@playwright/test";
import { mockServices } from "./fixtures";

test("copying the email confirms the result without moving the card or keyboard focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.clock.install();
  await mockServices(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(address: string) {
          document.documentElement.dataset.copied = address;
        },
      },
    });
  });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Copy email address" });
  const feedback = page.getByRole("status");
  const card = page.locator(".card-main");
  await button.focus();
  const before = await card.boundingBox();
  await button.press("Enter");
  await expect(page.locator("html")).toHaveAttribute(
    "data-copied",
    "calebkan1106@gmail.com",
  );
  await expect(feedback).toHaveText("Copied");
  await expect(feedback).toBeVisible();
  await expect(button).toBeFocused();
  expect(await card.boundingBox()).toEqual(before);
  await page.clock.fastForward(3000);
  await expect(feedback).toBeEmpty();
  await expect(button).toBeFocused();
});

test("an enlarged address wraps before the domain", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockServices(page);
  await page.goto("/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const lines = await page
    .locator('a[href^="mailto:"] span')
    .evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return Array.from(range.getClientRects())
        .filter((rect) => rect.width > 0)
        .map((rect) => rect.top);
    });
  expect(new Set(lines).size).toBe(2);
  expect(lines[1]).toBeGreaterThan(lines[0]);
});

test("a denied clipboard write leaves the enlarged email visible and usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockServices(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText() {
          throw new DOMException("Blocked", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const button = page.getByRole("button", { name: "Copy email address" });
  await button.click();
  const feedback = page.getByRole("status");
  const email = page.getByRole("link", {
    name: "Email calebkan1106@gmail.com",
  });
  await expect(feedback).toHaveText("Copy failed");
  await expect(email).toHaveAttribute("href", "mailto:calebkan1106@gmail.com");
  const message = await feedback.boundingBox();
  const address = await email.boundingBox();
  if (!message || !address) throw new Error("Missing copy feedback or email");
  expect(message.y + message.height).toBeLessThanOrEqual(address.y);
});
