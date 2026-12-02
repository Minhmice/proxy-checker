"use client";

import { useEffect, useMemo, useRef } from "react";
import { quotaTier } from "@/components/account-status-card";
import { useAccountQuota } from "@/components/antigravity-quota-widget";
import { DitherCard } from "@/components/dithercn/dither-card";
import { Gauge } from "@/components/dithercn/gauge";
import { CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { DitherBar } from "@/components/ui/dither";
import { Skeleton } from "@/components/ui/skeleton";
import { usePrefersReducedMotion } from "@/lib/dither";
import { computeQuotaSummary } from "@/lib/quota-summary";
import { cn } from "@/lib/utils";

const whole = (value: number) => String(Math.round(value));
const ROW_DELAYS = [70, 125, 165, 195] as const;

export function AggregateQuotaCard() {
  const { snapshot, loading } = useAccountQuota();
  const accounts = snapshot?.accounts ?? [];

  const summary = useMemo(() => computeQuotaSummary(accounts), [accounts]);
  const { totalAccounts, knownCount, enabledCount, averagePercent, providers } = summary;

  const reducedMotion = usePrefersReducedMotion();
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevProvidersRef = useRef<Map<
    string,
    { avg: number | null; known: number; enabled: number }
  > | null>(null);

  useEffect(() => {
    const next = new Map<string, { avg: number | null; known: number; enabled: number }>();
    const prev = prevProvidersRef.current;

    for (const provider of providers) {
      const entry = {
        avg: provider.averagePercent,
        known: provider.known,
        enabled: provider.enabled,
      };
      next.set(provider.id, entry);
      if (prev && !reducedMotion) {
        const old = prev.get(provider.id);
        if (
          old &&
          (old.avg !== entry.avg || old.known !== entry.known || old.enabled !== entry.enabled)
        ) {
          const row = rowRefs.current.get(provider.id);
          const tier = provider.averagePercent !== null ? quotaTier(provider.averagePercent) : null;
          const tint = tier ? `var(${tier.color})` : "var(--primary)";
          row?.animate(
            [
              { backgroundColor: `color-mix(in oklch, ${tint} 16%, transparent)` },
              { backgroundColor: "transparent" },
            ],
            { duration: 750, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
        }
      }
    }

    if (providers.length > 0) {
      prevProvidersRef.current = next;
    }
  }, [providers, reducedMotion]);

  return (
    <DitherCard
      glow="top-right"
      color="--primary"
      reach={240}
      strength={0.34}
      interactive
      radius={16}
    >
      <CardHeader className="gap-1">
        <h2 className="text-lg font-semibold">Aggregate quota</h2>
        <CardDescription>
          Session quota left, averaged across accounts with known readings.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {averagePercent === null ? (
          loading ? (
            <Skeleton className="h-48" />
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center gap-1 text-center">
              <p className="text-sm font-medium text-muted-foreground">Quota unavailable</p>
              <p className="text-xs text-muted-foreground">
                {totalAccounts === 0
                  ? "No accounts found."
                  : "No known quota readings available across accounts."}
              </p>
            </div>
          )
        ) : (
          <>
            <div className="flex flex-col items-center gap-1">
              <Gauge
                value={averagePercent}
                label="known average"
                unit="%"
                variant="half"
                size={260}
                showRange={false}
                color="--primary"
                fill="dotted"
                interactive
              />
              <p className="text-center text-sm text-muted-foreground tabular-nums">
                <span className="font-medium text-foreground">
                  <CountUp value={averagePercent} format={whole} delay={90} />%
                </span>{" "}
                known average
                <span className="block text-xs">
                  Coverage: <CountUp value={knownCount} format={whole} fromInitial="value" /> of{" "}
                  {totalAccounts} accounts reading (
                  <CountUp value={enabledCount} format={whole} fromInitial="value" /> enabled)
                </span>
              </p>
            </div>
            {providers.length > 0 && (
              <ul className="group/list divide-y divide-border border-y border-border">
                {providers.map((provider, index) => {
                  const hasReading = provider.averagePercent !== null;
                  const tier = hasReading ? quotaTier(provider.averagePercent!) : null;
                  const delay = ROW_DELAYS[Math.min(index, ROW_DELAYS.length - 1)];
                  return (
                    <li
                      key={provider.id}
                      ref={(el) => {
                        if (el) rowRefs.current.set(provider.id, el);
                        else rowRefs.current.delete(provider.id);
                      }}
                      style={
                        {
                          animationDelay: `${delay}ms`,
                          "--dither-hover-color": tier ? `var(${tier.color})` : "var(--primary)",
                        } as React.CSSProperties
                      }
                      className="quota-row-enter group/row dither-hover -mx-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-md px-2 py-3 transition-[opacity,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/list:[&:not(:hover)]:opacity-60"
                    >
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className="text-sm font-medium transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/row:translate-x-0.5">
                          {provider.name}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover/row:text-foreground/80">
                          {provider.enabled} of {provider.total} enabled · {provider.known}/
                          {provider.total} readings
                        </span>
                      </div>
                      <strong
                        className={cn(
                          "origin-right text-sm font-semibold tabular-nums transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/row:scale-[1.06]",
                          tier ? tier.text : "text-muted-foreground",
                        )}
                      >
                        {hasReading ? (
                          <>
                            {tier?.low && "Low · "}
                            <CountUp
                              value={provider.averagePercent!}
                              format={whole}
                              delay={delay}
                            />
                            % avg
                          </>
                        ) : (
                          "Unavailable"
                        )}
                      </strong>
                      <div
                        role="progressbar"
                        aria-valuenow={
                          hasReading ? Math.round(provider.averagePercent!) : undefined
                        }
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${provider.name} quota average`}
                        className="relative col-span-2 h-1.5 overflow-hidden rounded-sm bg-muted/20 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/row:scale-y-[1.4]"
                      >
                        {hasReading && (
                          <DitherBar
                            percent={provider.averagePercent!}
                            color={tier!.color}
                            delay={delay}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </DitherCard>
  );
}
