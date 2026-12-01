import test from "node:test";
import assert from "node:assert/strict";
import { computeQuotaSummary, isQuotaReadingKnown } from "../src/lib/quota-summary";

test("isQuotaReadingKnown returns true only for finite percentages with quotaAvailable=true", () => {
  assert.equal(isQuotaReadingKnown({ quotaAvailable: true, sessionPercentage: 0 }), true);
  assert.equal(isQuotaReadingKnown({ quotaAvailable: true, sessionPercentage: 85 }), true);
  assert.equal(isQuotaReadingKnown({ quotaAvailable: false, sessionPercentage: 85 }), false);
  assert.equal(isQuotaReadingKnown({ quotaAvailable: true, sessionPercentage: Number.NaN }), false);
  assert.equal(isQuotaReadingKnown({ quotaAvailable: false, sessionPercentage: 0 }), false);
});

test("computeQuotaSummary handles empty accounts list", () => {
  const summary = computeQuotaSummary([]);
  assert.equal(summary.totalAccounts, 0);
  assert.equal(summary.knownCount, 0);
  assert.equal(summary.unavailableCount, 0);
  assert.equal(summary.enabledCount, 0);
  assert.equal(summary.averagePercent, null);
  assert.deepEqual(summary.providers, []);
});

test("computeQuotaSummary computes known-reading average and separates unavailable readings", () => {
  const accounts = [
    {
      provider: "antigravity" as const,
      isActive: true,
      sessionPercentage: 80,
      quotaAvailable: true,
    },
    {
      provider: "antigravity" as const,
      isActive: false,
      sessionPercentage: 0,
      quotaAvailable: true,
    }, // valid zero
    {
      provider: "antigravity" as const,
      isActive: false,
      sessionPercentage: 50,
      quotaAvailable: false,
    }, // unavailable
    { provider: "codex" as const, isActive: true, sessionPercentage: 60, quotaAvailable: true },
  ];

  const summary = computeQuotaSummary(accounts);
  assert.equal(summary.totalAccounts, 4);
  assert.equal(summary.knownCount, 3);
  assert.equal(summary.unavailableCount, 1);
  assert.equal(summary.enabledCount, 2);

  // Global known sum: 80 + 0 + 60 = 140 / 3 = 46.6666...
  assert.ok(Math.abs((summary.averagePercent ?? 0) - 46.67) < 0.1);

  // Antigravity provider: 2 known (80 and 0), 1 unavailable -> avg = 40%
  const antigravity = summary.providers.find((p) => p.id === "antigravity");
  assert.ok(antigravity);
  assert.equal(antigravity.total, 3);
  assert.equal(antigravity.known, 2);
  assert.equal(antigravity.unavailable, 1);
  assert.equal(antigravity.enabled, 1);
  assert.equal(antigravity.averagePercent, 40);

  // Codex provider: 1 known (60), 0 unavailable -> avg = 60%
  const codex = summary.providers.find((p) => p.id === "codex");
  assert.ok(codex);
  assert.equal(codex.total, 1);
  assert.equal(codex.known, 1);
  assert.equal(codex.unavailable, 0);
  assert.equal(codex.enabled, 1);
  assert.equal(codex.averagePercent, 60);
});

test("computeQuotaSummary returns null average when all readings are unavailable", () => {
  const accounts = [
    {
      provider: "antigravity" as const,
      isActive: true,
      sessionPercentage: 0,
      quotaAvailable: false,
    },
    {
      provider: "antigravity" as const,
      isActive: false,
      sessionPercentage: 40,
      quotaAvailable: false,
    },
  ];

  const summary = computeQuotaSummary(accounts);
  assert.equal(summary.totalAccounts, 2);
  assert.equal(summary.knownCount, 0);
  assert.equal(summary.unavailableCount, 2);
  assert.equal(summary.averagePercent, null);

  const antigravity = summary.providers.find((p) => p.id === "antigravity");
  assert.ok(antigravity);
  assert.equal(antigravity.averagePercent, null);
  assert.equal(antigravity.known, 0);
  assert.equal(antigravity.unavailable, 2);
});

test("computeQuotaSummary counts valid zero percentages in average without skipping or treating as unavailable", () => {
  const accounts = [
    {
      provider: "antigravity" as const,
      isActive: true,
      sessionPercentage: 0,
      quotaAvailable: true,
    },
    {
      provider: "antigravity" as const,
      isActive: false,
      sessionPercentage: 100,
      quotaAvailable: true,
    },
  ];

  const summary = computeQuotaSummary(accounts);
  assert.equal(summary.totalAccounts, 2);
  assert.equal(summary.knownCount, 2);
  assert.equal(summary.unavailableCount, 0);
  assert.equal(summary.averagePercent, 50);
});
