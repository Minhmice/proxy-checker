"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useAccountQuota } from "@/components/antigravity-quota-widget";
import { useAuth } from "@/components/auth-provider";
import { CardContent, CardHeader } from "@/components/ui/card";
import { DitherCard } from "@/components/dithercn/dither-card";
import { DitherSwitch } from "@/components/dithercn/dither-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DitherBar } from "@/components/ui/dither";
import { Skeleton } from "@/components/ui/skeleton";
import { updateAntigravityAccountState } from "@/lib/api";
import { PROVIDER_LABEL, type AntigravityAccountState } from "@/lib/types";
import { CountUp } from "@/components/ui/count-up";
import { DitherScroll } from "@/components/ui/dither-scroll";

/** "metavocab@gmail.com" -> "me***@gmail.com". A name without "@" ("Account 2") is not secret and stays whole. */
function maskLabel(value: string) {
  const at = value.indexOf("@");
  return at === -1 ? value : `${value.slice(0, 2)}***${value.slice(at)}`;
}

/** Red at 20% or less, amber to 50%, green above. The label also says "Low", so color is never the only cue. */
export function quotaTier(percent: number) {
  if (percent <= 20) return { color: "--error", text: "text-error", low: true };
  if (percent <= 50) return { color: "--warning", text: "text-warning", low: false };
  return { color: "--success", text: "text-success", low: false };
}

const is403 = (err?: string | null) => Boolean(err && /403|forbidden/i.test(err));

export function AccountStatusCard() {
  const {
    snapshot,
    loading,
    unavailable,
    refreshing,
    rotating,
    canRefresh,
    refresh,
    rotate,
    acceptAccountSnapshot,
  } = useAccountQuota();
  const { password } = useAuth();
  const [pending, setPending] = useState<AntigravityAccountState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const accounts = snapshot?.accounts ?? [];

  async function toggle(account: AntigravityAccountState) {
    setPending(account);
    setActionError(null);
    try {
      acceptAccountSnapshot(
        await updateAntigravityAccountState(
          account.id,
          account.routerUrl,
          !account.isActive,
          password || undefined,
        ),
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Account update failed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <DitherCard
      glow="bottom-right"
      color="--primary"
      reach={240}
      strength={0.55}
      interactive
      radius={16}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="account-quota" className="text-base font-semibold tracking-tight">
            Account quota
          </h2>
        </div>
        {snapshot && (
          <Badge
            variant="outline"
            className="shrink-0 border-success/40 bg-success/10 text-success tabular-nums"
          >
            {snapshot.activeCount} / {accounts.length} enabled
          </Badge>
        )}
      </CardHeader>
      <CardContent className="@container/accounts flex min-w-0 flex-col gap-3">
        {actionError && (
          <div role="alert" className="text-sm text-error">
            {is403(actionError) ? (
              <div className="rounded-md border border-error/30 bg-error/5 p-2 text-xs">
                <p className="font-semibold text-error">Action forbidden (403)</p>
                <p className="mt-0.5 text-foreground/80">
                  Control password rejected or insufficient permissions. Verify your password and
                  9Router credentials in Settings.
                </p>
              </div>
            ) : (
              actionError
            )}
          </div>
        )}
        {unavailable && (
          <p role="status" className="text-sm text-muted-foreground">
            {snapshot ? "Showing last known quota." : "Quota unavailable."}
          </p>
        )}
        {loading && !snapshot ? (
          <Skeleton className="h-24" />
        ) : accounts.length ? (
          <DitherScroll label="Account quota list" className="max-h-[min(50dvh,28rem)]">
            <ul
              className="grid gap-x-4 px-1 @min-[30rem]/accounts:grid-cols-2"
              aria-label="Account quota"
            >
              {accounts.map((account, index) => {
                const label = maskLabel(account.email || account.name || account.id);
                const percent =
                  account.quotaAvailable && Number.isFinite(account.sessionPercentage)
                    ? Math.min(100, Math.max(0, account.sessionPercentage))
                    : null;
                const tier = percent === null ? null : quotaTier(percent);
                const delay = index * 90 + 150;
                const updating =
                  pending?.id === account.id && pending?.routerUrl === account.routerUrl;
                return (
                  <li
                    key={JSON.stringify([account.routerUrl, account.id])}
                    style={
                      {
                        "--row-order": Math.min(index, 8),
                        "--dither-hover-color": tier ? `var(${tier.color})` : "var(--warning)",
                      } as React.CSSProperties
                    }
                    className="row-enter group/acct dither-hover -mx-1 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 rounded-md border-b border-border/50 px-1 py-1.5 text-xs transition-[background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                  >
                    <div className="min-w-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/acct:translate-x-0.5">
                      <p className="wrap-anywhere font-medium" title={label}>
                        {label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {PROVIDER_LABEL[account.provider ?? "antigravity"]}
                      </p>
                    </div>
                    <div className="w-24 min-w-0 text-right tabular-nums">
                      <strong
                        className={cn(
                          "inline-block origin-right font-semibold transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/acct:scale-[1.06]",
                          tier?.text ?? "text-warning",
                        )}
                      >
                        {percent === null ? (
                          <span>
                            <span className="sr-only">Quota </span>Unavailable
                          </span>
                        ) : (
                          <>
                            {tier?.low && "Low · "}
                            <CountUp value={percent} delay={delay} />%
                          </>
                        )}
                      </strong>
                      {percent !== null && tier && (
                        <div
                          role="progressbar"
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${label} session quota remaining`}
                          className="relative mt-1 h-1 overflow-hidden rounded-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/acct:scale-y-[1.45]"
                        >
                          <DitherBar percent={percent} color={tier.color} delay={delay} />
                        </div>
                      )}
                    </div>
                    <DitherSwitch
                      color="--primary"
                      className="after:-inset-y-2.5"
                      checked={account.isActive}
                      disabled={
                        !canRefresh ||
                        Boolean(pending) ||
                        refreshing ||
                        rotating ||
                        unavailable ||
                        snapshot?.running
                      }
                      onCheckedChange={() => void toggle(account)}
                      aria-label={`Enable ${label}`}
                      aria-busy={updating || undefined}
                    />
                  </li>
                );
              })}
            </ul>
          </DitherScroll>
        ) : (
          !unavailable && (
            <p className="text-sm text-muted-foreground">
              No Antigravity or Codex accounts reported by 9Router.
            </p>
          )
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            variant="outline"
            className="dither-hover min-h-11 transition-[transform,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:active:scale-[0.97] motion-reduce:transition-none"
            disabled={!canRefresh || refreshing || rotating || Boolean(pending)}
            onClick={() => void refresh()}
          >
            {refreshing ? "Refreshing quota…" : "Refresh quota"}
          </Button>
          <Button
            variant="outline"
            className="dither-hover min-h-11 transition-[transform,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:active:scale-[0.97] motion-reduce:transition-none"
            disabled={
              !canRefresh ||
              refreshing ||
              rotating ||
              Boolean(pending) ||
              unavailable ||
              snapshot?.running
            }
            onClick={() => void rotate()}
          >
            {rotating ? "Running rotation…" : "Run rotation"}
          </Button>
        </div>
      </CardContent>
    </DitherCard>
  );
}
