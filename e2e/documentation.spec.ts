import { expect, test } from "./fixtures";

test("public documentation hub, module video player, search, theme, and mobile drawer @ui", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/documentation");
  await expect(
    page.getByRole("heading", { name: "Kyren Documentation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "All 14 modules — guides & walkthrough videos",
    }),
  ).toBeVisible();

  // Filter modules by group
  await page.getByRole("button", { name: "Work", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Tasks walkthrough preview/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Payroll walkthrough preview/i }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "All", exact: true }).click();

  // Navigate to Tasks module docs and verify Summary card + embedded video + Interactive UI tab
  await page.getByRole("link", { name: /Tasks walkthrough preview/i }).click();
  await expect(page).toHaveURL(/\/documentation\/modules\/tasks$/);
  await expect(
    page.getByRole("region", { name: "Summary at a glance" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Summary — At a Glance" }),
  ).toBeVisible();

  const video = page.locator("video");
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("src", "/videos/modules/tasks.mp4");

  await page.getByRole("tab", { name: "Interactive UI" }).click();
  await expect(page.getByRole("button", { name: /Screen 01/i })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Documentation navigation" }),
  ).toBeVisible();

  // Open search via button, search for webhook, and navigate
  await page.getByRole("button", { name: /Search docs/i }).click();
  const searchInput = page.getByRole("searchbox", {
    name: "Search documentation",
  });
  await searchInput.fill("webhook");
  await page
    .getByRole("button", { name: /Webhooks/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/documentation\/developers\/webhooks/);
  await expect(
    page.getByRole("heading", { name: "Webhooks & Signature Verification" }),
  ).toBeVisible();

  // Theme toggle dark / light
  await page.getByRole("button", { name: "Dark theme" }).first().click();
  await expect(page.locator(".landing-dark")).toBeVisible();
  await page.getByRole("button", { name: "Light theme" }).first().click();
  await expect(page.locator(".landing-light")).toBeVisible();

  // Cross-link from /modules/tasks -> /documentation/modules/tasks
  await page.goto("/modules/tasks");
  await expect(
    page.getByRole("link", { name: "Read documentation" }),
  ).toHaveAttribute("href", "/documentation/modules/tasks");

  // Mobile drawer navigation
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/documentation/modules/tasks");
  await page.getByRole("button", { name: "Docs menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Documentation menu" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: "REST API" }).click();
  await expect(page).toHaveURL(/\/documentation\/developers\/rest-api$/);

  expect(pageErrors).toEqual([]);
});
