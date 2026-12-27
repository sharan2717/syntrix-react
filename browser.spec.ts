import { test, expect } from "@playwright/test";
const feeds = "https://appraisal-joining-waving.ngrok-free.dev/video_feed_";
test.beforeEach(async ({ page }) => {
  await page.route(feeds + "*", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aO1sAAAAASUVORK5CYII=",
        "base64",
      ),
    }),
  );
});
for (const width of [320, 375, 390, 430, 1440])
  test("workspace " + width, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 850 });
    await page.goto(width === 1440 ? "/owner" : "/ajith");
    await expect(page.getByText("Connected", { exact: true })).toBeVisible();
    await expect(page.locator(".tile:visible canvas").first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width !== 1440)
      await expect(page.getByText("Journal", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "New setup for EURUSD" }).click();
    await page.getByText("Use latest completed candle").click();
    await expect(page.getByLabel("Raw SL")).not.toHaveValue("");
    await page.getByText("Start monitoring").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByText("Edit", { exact: true }).click();
    await page.getByLabel("Spread · price").fill("0.00001");
    await page.getByText("Save & replay").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Event timeline")).toBeVisible();
    await page.reload();
    await expect(page.locator(".item").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

test("tap a candle and switch workspace", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.route(feeds + "*", (route) => route.abort());
  await page.goto("/malai");
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  const canvas = page.locator(".tile:visible canvas").first();
  await expect(canvas).toBeVisible();
  await canvas.tap({ position: { x: 110, y: 90 }, force: true });
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Raw SL")).not.toHaveValue("");
  await page.getByLabel("Close", { exact: true }).click();
  await page
    .getByRole("button", { name: "NAS100 / US500", exact: true })
    .click();
  await expect(page.locator(".tile.picked strong")).toHaveText("NAS100");
  await context.close();
});
test("owner records entry and exit", async ({ page }) => {
  await page.goto("/owner");
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByRole("button", { name: /Record manual entry/ }).click();
  await page.getByLabel("Entry price").fill("1.075");
  await page.getByLabel("Lots").fill("0.1");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Record manual entry" })
    .click();
  await page.getByText("Record exit", { exact: true }).click();
  await page.getByLabel("Exit price").fill("1.076");
  await page.getByLabel("Actual net P&L").fill("9.5");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Record exit" })
    .click();
  await expect(page.getByText("9.5 USD")).toBeVisible();
});

for (const user of ["owner", "ajith", "malai"])
  test(
    user + " can journal a historical setup without reopening it",
    async ({ page }) => {
      if (user !== "owner")
        await page.setViewportSize({ width: 375, height: 812 });
      await page.goto("/" + user);
      await page.getByRole("button", { name: "New setup for EURUSD" }).click();
      await page.getByText("Use latest completed candle").click();
      await page.getByLabel("Raw SL").fill("1.08000");
      await page.getByLabel("Confirmation line").fill("1.09000");
      await expect(page.locator(".level-preview .plot")).toHaveAttribute(
        "aria-label",
        "SL 1.08 CL 1.09",
      );
      await page.getByText("Start monitoring").click();
      await expect(page.locator(".picked .plot")).toHaveAttribute(
        "aria-label",
        "SL 1.08 CL 1.09",
      );
      page.once("dialog", (d) => d.accept());
      await page.getByText("Cancel setup", { exact: true }).click();
      await page.getByRole("button", { name: "History" }).click();
      await page.getByText("Add to journal", { exact: true }).first().click();
      await expect(page.getByLabel("Effective SL")).toHaveValue("1.08");
      await expect(page.locator(".capture canvas").first()).toBeVisible();
      await page.getByLabel("Entry price").fill("1.091");
      await page.getByLabel("Lots").fill("0.1");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Add to journal" })
        .click();
      await expect(page.getByText(/UNVERIFIED/).first()).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: "Journal", exact: true }).click();
      const thumb = page
        .getByRole("button", { name: "View trade screenshot" })
        .first();
      await thumb.click();
      await expect(
        page.getByAltText("Trade screenshot enlarged"),
      ).toBeVisible();
      await page.getByLabel("Close", { exact: true }).click();

      await page.getByRole("button", { name: "History" }).click();
      await expect(
        page
          .locator(".item .state")
          .filter({ hasText: /cancelled/i })
          .first(),
      ).toBeVisible();
    },
  );

test("Asterix keeps M1 setups separate from M15", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto("/malai");
  await page.getByRole("button", { name: "Asterix", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Asterix" })).toBeVisible();
  await expect(page.locator(".picked .instrument small")).toHaveText("M1");
  await page.getByRole("button", { name: "New setup for EURUSD" }).click();
  await page.getByText("Use latest completed candle").click();
  await expect(page.locator(".sheet .note")).toContainText("M1 ");
  await page.getByLabel("Raw SL").fill("1.075");
  await page.getByLabel("Confirmation line").fill("1.091");
  await page.getByText("Start monitoring").click();
  await expect(page.locator(".item strong small").first()).toHaveText("M1");
  await expect(page.locator(".picked .plot")).toHaveAttribute(
    "aria-label",
    "SL 1.075 CL 1.091",
  );
  await page.getByRole("button", { name: "Syntrix", exact: true }).click();
  await expect(page.locator(".picked .instrument small")).toHaveText("M15");
  await expect(
    page.locator(".item strong small").getByText("M1", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Asterix", exact: true }).click();
  await expect(page.locator(".item strong small").first()).toHaveText("M1");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("pair trend windows use the assigned feeds and support expand, collapse and retry", async ({
  page,
}) => {
  await page.goto("/owner");
  const fx = page.getByRole("region", {
    name: "EURUSD / GBPUSD trend",
    exact: true,
  });
  const indices = page.getByRole("region", {
    name: "NAS100 / US500 trend",
    exact: true,
  });
  await expect(fx.locator("img")).toHaveAttribute("src", feeds + "2");
  await expect(indices.locator("img")).toHaveAttribute("src", feeds + "1");
  await expect(fx.getByRole("status")).toHaveText("Live");
  await fx.getByRole("button", { name: /Enlarge/ }).click();
  await expect(fx).toHaveClass(/enlarged/);
  await page.keyboard.press("Escape");
  await fx.getByRole("button", { name: /Hide/ }).click();
  await expect(fx.locator("img")).toHaveCount(0);
  await page.route(
    feeds + "2",
    (route) => route.fulfill({ status: 403, body: "unavailable" }),
    { times: 1 },
  );
  await fx.getByRole("button", { name: /Show/ }).click();
  await expect(fx.getByText("Trend feed unavailable")).toBeVisible();
  await fx.getByRole("button", { name: "Retry" }).click();
  await expect(fx.getByRole("status")).toHaveText("Live");
  await page.getByRole("button", { name: "Asterix" }).click();
  await expect(indices.locator("img")).toHaveAttribute("src", feeds + "1");
});

test("STX creates setups for the chosen instrument and separates monitoring by timeframe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto("/owner");
  await expect(page.locator("header .brand")).toHaveText("STX");
  await expect(page.getByRole("button", { name: /New setup for/ })).toHaveCount(
    4,
  );
  await page.getByRole("button", { name: "New setup for GBPUSD" }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName(/GBPUSD M15/);
  const day = await page.getByLabel("Expiry date").inputValue();
  expect(day).toBe(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
      new Date(),
    ),
  );
  await expect(page.getByLabel("Expiry time")).toHaveValue("");
  await page.getByLabel("Raw SL").fill("1.20");
  await page.getByLabel("Confirmation line").fill("1.32");
  await page.getByText("Start monitoring").click();
  await page.getByRole("button", { name: "Setups", exact: true }).click();
  const m15 = page.getByRole("region", { name: "Syntrix setups" });
  const m1 = page.getByRole("region", { name: "Asterix setups" });
  const item = m15.locator(".item").filter({ hasText: "GBPUSD" }).first();
  await expect(item).toHaveClass(/pending/);
  await expect(item.locator(".monitor-flag")).toHaveText("Monitoring");
  await expect(item).toContainText("Missing TP and expiry");
  await expect(m1).toBeVisible();
  await item.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Target", { exact: true }).fill("1.40");
  await page.getByLabel("Expiry date").fill("2099-01-01");
  await page.getByLabel("Expiry time").fill("13:00");
  await page.getByText("Save & replay").click();
  await expect(item).toHaveClass(/normal/);
  await expect(item.locator(".monitor-flag")).toHaveText("Monitoring");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
