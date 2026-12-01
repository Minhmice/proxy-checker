"use client";

import { useMemo } from "react";
import { quotaTier } from "@/components/account-status-card";
import { useAccountQuota } from "@/components/antigravity-quota-widget";
import { Gauge } from "@/components/dithercn/gauge";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { DitherBar } from "@/components/ui/dither";
import { Skeleton } from "@/components/ui/skeleton";
import { computeQuotaSummary } from "@/lib/quota-summary";
import { cn } from "@/lib/utils";

const whole = (value: number) => String(Math.round(value));

export function AggregateQuotaCard() {
  const { snapshot, loading, unavailable } = useAccountQuota();
  const accounts = snapshot?.accounts ?? [];

  const summary = useMemo(() => computeQuotaSummary(accounts), [accounts]);
  const { totalAccounts, knownCount, unavailableCount, enabledCount, averagePercent, providers } =
    summary;

  return (
    <Card>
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
            {(unavailable || unavailableCount > 0) && (
              <p role="status" className="text-sm text-warning">
                {unavailable
                  ? "Showing last known quota."
                  : `${unavailableCount} of ${totalAccounts} readings unavailable (excluded from average).`}
              </p>
            )}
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
              />
              <p className="text-center text-sm text-muted-foreground tabular-nums">
                <span className="font-medium text-foreground">
                  <CountUp value={averagePercent} format={whole} delay={200} />%
                </span>{" "}
                known average
                <span className="block text-xs">
                  Coverage: {knownCount} of {totalAccounts} accounts reading ({enabledCount}{" "}
                  enabled)
                </span>
              </p>
            </div>
            {providers.length > 0 && (
              <ul className="divide-y divide-border border-y border-border">
                {providers.map((provider, index) => {
                  const hasReading = provider.averagePercent !== null;
                  const tier = hasReading ? quotaTier(provider.averagePercent!) : null;
                  const delay = 300 + index * 120;
                  return (
                    <li
                      key={provider.id}
                      style={{ "--row-order": index } as React.CSSProperties}
                      className="row-enter grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 py-3"
                    >
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className="text-sm font-medium">{provider.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {provider.enabled} of {provider.total} enabled · {provider.known}/
                          {provider.total} readings
                        </span>
                      </div>
                      <strong
                        className={cn(
                          "text-sm font-semibold tabular-nums",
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
                        className="relative col-span-2 h-1.5 overflow-hidden rounded-sm bg-muted/20"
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
    </Card>
  );
}
