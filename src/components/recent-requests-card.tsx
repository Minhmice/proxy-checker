"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { DitherCard } from "@/components/dithercn/dither-card";
import { formatTokens } from "@/components/ninerouter/mini-usage-card";
import { CardContent, CardHeader } from "@/components/ui/card";
import { DitherScroll } from "@/components/ui/dither-scroll";
import { Skeleton } from "@/components/ui/skeleton";
import { Status, StatusIndicator } from "@/components/ui/status";
import { fetchRecentRequests } from "@/lib/api";
import {
  LARGE_INPUT_TOKENS,
  formatAgo,
  isLargeRequest,
  keyRequests,
  type KeyedRequest,
} from "@/lib/recent-requests";
import { cn } from "@/lib/utils";

const POLL_MS = 2_000;
const COLUMNS =
  "grid grid-cols-[0.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 sm:grid-cols-[0.5rem_minmax(0,1fr)_auto_4.75rem] sm:gap-x-3";

type Row = KeyedRequest & { fresh: boolean };

export function RecentRequestsCard() {
  const { password } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    let request: AbortController | undefined;
    async function load() {
      if (document.hidden || request) return;
      const controller = new AbortController();
      request = controller;
      try {
        const { requests } = await fetchRecentRequests(password || undefined, controller.signal);
        if (controller.signal.aborted) return;
        const keyed = keyRequests(requests);
        const previous = seen.current;
        const next = new Set(keyed.map((item) => item.key));
        seen.current = next;
        setError(null);
        // The first load only seeds history: opening the dashboard never replays old alerts.
        if (!previous) return setRows(keyed.map((item) => ({ ...item, fresh: false })));
        const arrived = keyed.filter((item) => !previous.has(item.key));
        if (!arrived.length) return;
        for (const item of arrived) {
          if (!isLargeRequest(item)) continue;
          toast.warning(`Large request: ${item.promptTokens.toLocaleString()} input tokens`, {
            id: item.key,
            description: `${item.model} exceeded ${LARGE_INPUT_TOKENS.toLocaleString()} tokens`,
            duration: 12_000,
          });
        }
        const fresh = new Set(arrived.map((item) => item.key));
        setNow(Date.now());
        setRows(keyed.map((item) => ({ ...item, fresh: fresh.has(item.key) })));
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Recent requests failed.");
        }
      } finally {
        request = undefined;
      }
    }
    const initial = window.setTimeout(load, 0);
    const poll = window.setInterval(load, POLL_MS);
    const clock = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(poll);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", load);
      request?.abort();
    };
  }, [password]);

  const live = rows !== null && !error;

  return (
    <DitherCard
      glow="bottom-left"
      color="--primary"
      reach={240}
      interactive
      radius={16}
      className="min-w-0"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Recent requests</h2>
        <Status variant={error ? "warning" : live ? "success" : "default"} aria-live="off">
          <StatusIndicator pulse={live} />
          {error ? "Reconnecting" : live ? "Live" : "Loading"}
        </Status>
      </CardHeader>
      <CardContent className="relative min-w-0">
        {error && (
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            {rows
              ? "Showing last known requests. Retrying…"
              : "Couldn’t load recent requests. Retrying…"}
          </p>
        )}
        <div
          aria-hidden="true"
          className={cn(
            COLUMNS,
            "max-sm:hidden h-9 border-b border-border text-xs font-semibold uppercase tracking-wider text-muted-foreground",
          )}
        >
          <span />
          <span>Model</span>
          <span className="text-right">In / Out</span>
          <span className="text-right">When</span>
        </div>
        <DitherScroll
          label="Recent requests"
          className="max-h-[min(36vh,22rem)] pb-4 lg:max-h-[min(76dvh,44rem)]"
        >
          {rows === null && !error ? (
            <div aria-hidden="true" className="grid gap-3 px-3 py-3">
              {[0, 1, 2, 3, 4].map((index) => (
                <Skeleton key={index} className="h-4 w-full" />
              ))}
            </div>
          ) : rows?.length ? (
            <ul aria-label="Recent requests" className="group/list divide-y divide-border/50">
              {rows.map((row, index) => {
                const large = isLargeRequest(row);
                const ok = row.status === "ok" || row.status === "success";
                return (
                  <li
                    key={row.key}
                    data-large={large}
                    style={
                      {
                        "--row-order": row.fresh ? 0 : Math.min(index, 8),
                        animationDelay: row.fresh ? "0ms" : undefined,
                        "--dither-hover-color": large
                          ? "var(--warning)"
                          : ok
                            ? "var(--success)"
                            : "var(--error)",
                      } as React.CSSProperties
                    }
                    className={cn(
                      COLUMNS,
                      "row-enter group/req dither-hover rounded-md py-2.5 text-xs transition-[opacity,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/list:[&:not(:hover)]:opacity-65",
                      row.fresh && "request-flash",
                      large && "bg-warning/10",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:scale-125",
                        ok ? "bg-success" : "bg-error",
                      )}
                    >
                      <span className="sr-only">{ok ? "Succeeded" : "Failed"}</span>
                    </span>
                    <span className="col-span-2 flex min-w-0 items-center gap-2 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:translate-x-0.5 sm:col-span-1">
                      <span
                        className="wrap-anywhere font-mono text-zinc-200 sm:truncate"
                        title={row.model}
                      >
                        {row.model}
                      </span>
                      {large && (
                        <Status variant="warning" className="px-1.5 py-0 text-[0.625rem]">
                          Large
                        </Status>
                      )}
                    </span>
                    <span
                      className="col-start-2 flex origin-right items-center gap-2 whitespace-nowrap tabular-nums transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:scale-[1.04] sm:col-start-auto sm:justify-end"
                      title={`${row.promptTokens.toLocaleString()} in, ${row.completionTokens.toLocaleString()} out`}
                    >
                      <span
                        className={cn(
                          "inline-flex items-center",
                          large ? "font-semibold text-warning" : "text-primary",
                        )}
                      >
                        {row.promptTokens >= 100_000
                          ? formatTokens(row.promptTokens)
                          : row.promptTokens.toLocaleString()}
                        <ArrowUp
                          aria-label="input"
                          className="size-3 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:-translate-y-0.5"
                          strokeWidth={1.5}
                        />
                      </span>
                      <span className="inline-flex items-center text-success">
                        {row.completionTokens.toLocaleString()}
                        <ArrowDown
                          aria-label="output"
                          className="size-3 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:translate-y-0.5"
                          strokeWidth={1.5}
                        />
                      </span>
                    </span>
                    <span className="text-right whitespace-nowrap tabular-nums text-muted-foreground transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover/req:text-foreground/80">
                      {formatAgo(row.timestamp, now)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-6 text-sm text-muted-foreground">
              {!error && "No requests yet. New requests appear here as they arrive."}
            </p>
          )}
        </DitherScroll>
      </CardContent>
    </DitherCard>
  );
}
