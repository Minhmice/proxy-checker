"use client";

import { useId, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { TokenUsageCard, TOKEN_USAGE_PERIODS } from "@/components/token-usage-card";
import { AccountStatusCard } from "@/components/account-status-card";
import { Button } from "@/components/ui/button";
import { AggregateQuotaCard } from "@/components/aggregate-quota-card";
import { Reveal } from "@/components/ui/reveal";
import { Contours } from "@/components/dithercn/contours";
import {
  DitherTabs,
  DitherTabsContent,
  DitherTabsList,
  DitherTabsTrigger,
} from "@/components/dithercn/dither-tabs";

export default function DashboardPage() {
  const [period, setPeriod] = useState("today");
  const panelId = useId();
  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      <Contours
        lines={14}
        index={5}
        relief={0.5}
        cell={3}
        speed={0.6}
        palette={["--dither-paper", "oklch(0.30 0 0)", "oklch(0.50 0 0)"]}
        className="fixed inset-0 -z-10"
      />
      <Reveal order={0}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="max-w-6xl text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              Usage overview
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Account rotation and usage for 9Router.
            </p>
          </div>
          <Button asChild variant="outline" className="min-h-11">
            <a href="https://9router.minhmice.com/dashboard/usage">
              9Router usage history <ArrowUpRight data-icon="inline-end" strokeWidth={1.5} />
            </a>
          </Button>
        </header>
      </Reveal>
      <DitherTabs
        value={period}
        onValueChange={setPeriod}
        color="--primary"
        className="min-w-0 gap-5"
      >
        <Reveal order={1}>
          <DitherTabsList
            aria-label="Usage period"
            className="h-auto gap-0 rounded-xl border border-border bg-card [&>[role=tab]]:min-h-11 [&>[role=tab]]:px-3 [&>[role=tab]]:text-xs/4! [&>[role=tab]]:font-semibold!"
          >
            {TOKEN_USAGE_PERIODS.map((option) => (
              <DitherTabsTrigger
                key={option.id}
                value={option.id}
                id={`${panelId}-${option.id}`}
                aria-controls={panelId}
              >
                {option.label}
              </DitherTabsTrigger>
            ))}
          </DitherTabsList>
        </Reveal>
        {/* The periods share one panel so live polling and display controls stay mounted. */}
        <DitherTabsContent
          value={period}
          id={panelId}
          aria-labelledby={`${panelId}-${period}`}
          className="min-w-0"
        >
          <TokenUsageCard
            period={period}
            accounts={
              <div className="grid gap-4">
                <div className="contents lg:max-xl:[&>*]:order-1">
                  <AggregateQuotaCard />
                </div>
                <AccountStatusCard />
              </div>
            }
          />
        </DitherTabsContent>
      </DitherTabs>
    </div>
  );
}
