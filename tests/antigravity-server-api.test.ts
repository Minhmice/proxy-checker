import test from "node:test";
import assert from "node:assert/strict";
import { createAntigravityRotator } from "../src/server/antigravity-rotator.js";
import type { AntigravityRotatorSnapshot } from "../src/lib/types.js";

test("antigravity rotator snapshot returns correct structure and values", () => {
  const mockRotator = createAntigravityRotator({
    dataDir: "data",
    providers: ["antigravity"],
    listConnections: async () => [],
    getUsage: async () => ({}),
  });

  const snapshot = mockRotator.getSnapshot();
  assert.equal(typeof snapshot.running, "boolean");
  assert.equal(typeof snapshot.totalAccounts, "number");
  assert.equal(typeof snapshot.activeCount, "number");
  assert.equal(Array.isArray(snapshot.accounts), true);
});

test("refreshQuota performs read-only fresh collection without activating or deactivating", async () => {
  let updateCalls = 0;
  const connections = [
    { id: "acc-1", provider: "antigravity", isActive: true, email: "a@example.com" },
    { id: "acc-2", provider: "antigravity", isActive: false, email: "b@example.com" },
  ];
  const mockRotator = createAntigravityRotator({
    dataDir: "data",
    providers: ["antigravity"],
    listConnections: async () => connections,
    getUsage: async (id) => ({
      quotas: {
        gemini_session: { remainingPercentage: id === "acc-1" ? 10 : 90 },
      },
    }),
    updateConnection: async () => {
      updateCalls++;
      return {};
    },
  });

  const initialRotationAt = mockRotator.getSnapshot().lastRotationAt;
  const snapshot = await mockRotator.refreshQuota();

  assert.equal(updateCalls, 0, "refreshQuota must not activate or deactivate accounts");
  assert.equal(
    snapshot.lastRotationAt,
    initialRotationAt,
    "refreshQuota must not update lastRotationAt",
  );
  assert.equal(snapshot.totalAccounts, 2);
  assert.equal(snapshot.accounts.find((a) => a.id === "acc-1")?.sessionPercentage, 10);
  assert.equal(snapshot.accounts.find((a) => a.id === "acc-2")?.sessionPercentage, 90);
});

test("runRotation executes rotation when eligible candidates exist", async () => {
  const updates: Array<{ id: string; isActive?: boolean }> = [];
  let connections = [
    { id: "acc-1", provider: "antigravity", isActive: true, email: "a@example.com" },
    { id: "acc-2", provider: "antigravity", isActive: false, email: "b@example.com" },
  ];
  const mockRotator = createAntigravityRotator({
    dataDir: "data",
    providers: ["antigravity"],
    listConnections: async () => connections,
    getUsage: async (id) => ({
      quotas: {
        gemini_session: { remainingPercentage: id === "acc-1" ? 1 : 90 },
      },
    }),
    updateConnection: async (id, patch) => {
      updates.push({ id, ...patch });
      connections = connections.map((c) => (c.id === id ? { ...c, ...patch } : c));
      return {};
    },
  });

  const snapshot = await mockRotator.runRotation({ force: true });
  assert.ok(updates.length > 0, "runRotation must update accounts");
  assert.ok(snapshot.lastRotationAt !== null, "runRotation must record rotation timestamp");
});
