"use client";

import { useEffect, useState } from "react";
import { DitherCard } from "@/components/dithercn/dither-card";
import { Heatmap } from "@/components/dithercn/heatmap";
import { Badge } from "@/components/ui/badge";
import { CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTokens } from "@/components/ninerouter/mini-usage-card";

interface UsageDay {
  date: string;
  value: number;
}

export function TokenHeatmapCard() {
  const [days, setDays] = useState<UsageDay[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/ninerouter/chart", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Usage chart unavailable");
        const rows: unknown = await response.json();
        if (!Array.isArray(rows) || rows.length !== 60) throw new Error("Invalid usage chart");
        const now = new Date();
        const data = rows.map((row: { label?: unknown; tokens?: unknown }) => {
          if (
            typeof row?.label !== "string" ||
            typeof row.tokens !== "number" ||
            !Number.isFinite(row.tokens) ||
            row.tokens < 0
          )
            throw new Error("Invalid usage chart entry");
          let date = new Date(`${row.label}, ${now.getUTCFullYear()} 00:00:00 UTC`);
          if (Number.isNaN(date.getTime())) throw new Error("Invalid usage chart date");
          if (date.getTime() > now.getTime() + 2 * 86400000)
            date = new Date(`${row.label}, ${now.getUTCFullYear() - 1} 00:00:00 UTC`);
          return { date: date.toISOString().slice(0, 10), value: row.tokens };
        });
        setDays(data);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const latest = days?.at(-1)?.date;
  const month = latest?.slice(0, 7);
  let total = 0;
  let peak = 0;
  let activeDays = 0;
  let monthDays = 0;
  for (const { date, value } of days ?? []) {
    if (date.slice(0, 7) !== month) continue;
    monthDays++;
    total += value;
    peak = Math.max(peak, value);
    if (value > 0) activeDays++;
  }
  const monthLabel = latest
    ? new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${latest}T00:00:00Z`),
      )
    : "";

  return (
    <DitherCard
      glow="bottom-right"
      color="--primary"
      reach={150}
      strength={0.22}
      interactive
      radius={16}
      className="min-w-0"
    >
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="text-base font-semibold tracking-tight">Token activity</h2>
          {monthLabel && <Badge variant="outline">{monthLabel}</Badge>}
        </div>
        <CardDescription className="tabular-nums">
          {days && (
            <>
              <span className="font-medium text-foreground">{formatTokens(total)}</span> tokens this
              month ·{" "}
            </>
          )}
          9Router
        </CardDescription>
      </CardHeader>
      <CardContent className="@container/activity relative min-w-0">
        {error && (
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            {days
              ? "Showing last known token activity. Retrying…"
              : "Token activity unavailable. Retrying…"}
          </p>
        )}
        {days ? (
          <div className="grid items-start gap-4 @min-[27rem]/activity:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Heatmap
              className="max-w-60"
              data={days}
              weeks={6}
              weekStart={1}
              color="--primary"
              unit="tokens"
              cell={6}
            />
            <dl
              aria-label="Monthly token summary"
              className="divide-y divide-border border-t border-border @min-[27rem]/activity:mt-5"
            >
              {[
                ["Peak day", `${formatTokens(peak)} tokens`],
                ["Daily average", `${formatTokens(total / Math.max(monthDays, 1))} tokens`],
                ["Active days", `${activeDays} / ${monthDays}`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-2.5 text-sm"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-mono font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : !error ? (
          <div role="status">
            <span className="sr-only">Loading token activity…</span>
            <Skeleton className="h-52 max-w-60 motion-reduce:animate-none" />
          </div>
        ) : null}
      </CardContent>
    </DitherCard>
  );
}
