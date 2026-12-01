import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AntigravityQuotaWidget } from "../src/components/antigravity-quota-widget";
import { SidebarProvider } from "../src/components/ui/sidebar";
import { mockAntigravityStatus } from "../src/mocks/fixtures";

test("quota disclosure announces known readings in both expanded and icon-only modes", () => {
  for (const open of [true, false]) {
    for (const known of [true, false]) {
      const snapshot = {
        ...mockAntigravityStatus,
        accounts: mockAntigravityStatus.accounts.map((a) => ({
          ...a,
          quotaAvailable: known && a.isActive,
        })),
      };
      const noop = async () => {};
      const html = renderToStaticMarkup(
        createElement(
          SidebarProvider,
          { open },
          createElement(AntigravityQuotaWidget, {
            snapshot,
            loading: false,
            unavailable: false,
            error: null,
            refreshing: false,
            rotating: false,
            canRefresh: true,
            refresh: noop,
            rotate: noop,
            acceptAccountSnapshot: noop,
          }),
        ),
      );
      const button = html.match(/<button\b[^>]*>/)?.[0] ?? "";
      assert.match(button, /aria-expanded="false"/);
      assert.match(
        button,
        known
          ? /aria-label="Account quota 85% avg · 1\/2 reading · 1 active"/
          : /aria-label="Account quota Unavailable · 0\/2 reading · 1 active"/,
      );
    }
  }
});
