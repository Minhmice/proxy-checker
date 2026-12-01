import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import type { AntigravityRotatorSnapshot } from "../../src/lib/types.js";

const snapshot: AntigravityRotatorSnapshot = {
  lastRunAt: null,
  running: false,
  activeCount: 5,
  totalAccounts: 16,
  totalSessionQuotaPercentage: 1140,
  maxPossiblePercentage: 1600,
  accounts: Array.from({ length: 16 }, (_, i) => ({
    id: `account-${i + 1}`,
    email: "",
    name: `Account ${i + 1}`,
    provider: i < 8 ? "antigravity" : "codex",
    isActive: i < 5,
    sessionPercentage: i === 0 ? 15 : 75,
    weeklyPercentage: 90,
    resetAt: null,
    thresholdPercentage: null,
    quotaAvailable: i !== 1,
    lastCheckedAt: 0,
    ...(i === 1 ? { lastError: "Upstream quota request returned 403" } : {}),
  })),
};

// Run against the local dev server; all API traffic in this browser context is intercepted.
test("desktop shows 16 account rows in two columns and smaller screens can reach the last switch", {
  timeout: 20_000,
}, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  await page.route(/\/api\//, async (route) => {
    switch (new URL(route.request().url()).pathname) {
      case "/api/auth/session":
        return route.fulfill({ json: { authenticated: true } });
      case "/api/antigravity/status":
        return route.fulfill({ json: snapshot });
      default:
        return route.fulfill({ status: 503, json: { error: "Not part of quota layout fixture" } });
    }
  });
  await page.goto("http://localhost:1300/", { waitUntil: "domcontentloaded" });

  const section = page.getByRole("region", { name: "Account quota", exact: true }).filter({
    has: page.getByRole("heading", { name: "Account quota" }),
  });
  const accountList = section.getByRole("list", { name: "Account quota", exact: true });
  const rows = accountList.getByRole("listitem");
  await rows.nth(15).waitFor();
  assert.equal(await rows.count(), 16);
  assert.match(await rows.nth(1).innerText(), /Unavailable/);
  assert.doesNotMatch(
    await section.innerText(),
    /Provider breakdown|Upstream quota request returned 403/,
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const sideBySide = await rows.first().evaluate((row) => {
    const first = row.getBoundingClientRect();
    const second = row.nextElementSibling?.getBoundingClientRect();
    return second && first.y === second.y && first.x < second.x;
  });
  assert.ok(sideBySide, "desktop must show two accounts per row");

  const list = section.getByRole("region", { name: "Account quota list" });
  assert.ok(
    await list.evaluate(
      (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth,
    ),
    "all 16 compact rows must fit in the desktop panel",
  );
  const panel = await list.boundingBox();
  assert.ok(panel && panel.y + panel.height <= 900, "desktop quota rows must start above the fold");

  for (const viewport of [
    { width: 1440, height: 640 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    // The resize command can resolve before Chromium presents the resized layout.
    await page.waitForFunction(
      ({ width, height }) => window.innerWidth === width && window.innerHeight === height,
      viewport,
    );
    const sameColumn = await rows
      .first()
      .evaluate(
        (row) =>
          row.getBoundingClientRect().x === row.nextElementSibling?.getBoundingClientRect().x,
      );
    assert.equal(sameColumn, viewport.width === 390);
    assert.ok(
      await list.evaluate(
        (el) => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth,
      ),
    );
    await list.focus();
    await list.press("Home");
    const atEdge = (end: boolean) =>
      page.waitForFunction((end) => {
        const el = document.activeElement;
        if (el?.getAttribute("aria-label") !== "Account quota list") return false;
        return end ? el.scrollHeight - el.scrollTop - el.clientHeight <= 1 : el.scrollTop === 0;
      }, end);
    await atEdge(false);
    await list.press("End");
    await atEdge(true);
    const lastSwitch = rows.last().getByRole("switch", { name: "Enable Account 16" });
    assert.ok(
      await lastSwitch.evaluate((button) => {
        const bounds = button.getBoundingClientRect();
        const scrollBounds = button.closest('[role="region"]')?.getBoundingClientRect();
        return (
          scrollBounds && bounds.top >= scrollBounds.top && bounds.bottom <= scrollBounds.bottom
        );
      }),
      "keyboard scrolling must reveal the last switch inside the panel",
    );
  }
});
