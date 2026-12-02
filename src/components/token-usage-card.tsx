"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeftRight, Pause, Play, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { fetchTokenUsage } from "@/lib/api";
import { formatTokens } from "@/components/ninerouter/mini-usage-card";
import type { AggregatedTokenUsage } from "@/lib/types";
import { DitherCard } from "@/components/dithercn/dither-card";
import { Button } from "@/components/ui/button";
import { RecentRequestsCard } from "@/components/recent-requests-card";
import { TokenHeatmapCard } from "@/components/token-heatmap-card";
import { CardContent, CardHeader } from "@/components/ui/card";
import { DitherFade } from "@/components/dithercn/dither-fade";
import { DitherScroll } from "@/components/ui/dither-scroll";
import { fillStyle, useFrameLoop, usePrefersReducedMotion } from "@/lib/dither";
import { Reveal } from "@/components/ui/reveal";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const MATRIX_FONT: Record<string, number[][]> = {
  $: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 1],
    [1, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 1],
    [1, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  "0": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "1": [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
  ],
  "2": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 1, 1, 0],
    [0, 1, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
  ],
  "3": [
    [1, 1, 1, 1, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 0],
  ],
  "4": [
    [0, 0, 0, 1, 0],
    [0, 0, 1, 1, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 1, 0],
    [0, 0, 0, 1, 0],
  ],
  "5": [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "6": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "7": [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
  ],
  "8": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "9": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  ".": [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [1, 1],
    [1, 1],
  ],
  ",": [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 1],
    [1, 0],
  ],
  "+": [
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  "-": [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  M: [
    [1, 0, 0, 0, 1],
    [1, 1, 0, 1, 1],
    [1, 0, 1, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
  ],
  K: [
    [1, 0, 0, 0, 1],
    [1, 0, 0, 1, 0],
    [1, 0, 1, 0, 0],
    [1, 1, 0, 0, 0],
    [1, 0, 1, 0, 0],
    [1, 0, 0, 1, 0],
    [1, 0, 0, 0, 1],
  ],
  B: [
    [1, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 0],
  ],
  T: [
    [1, 1, 1, 1, 1],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
  ],
  "—": [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
};

MATRIX_FONT.m = MATRIX_FONT.M;
MATRIX_FONT.k = MATRIX_FONT.K;
MATRIX_FONT.b = MATRIX_FONT.B;
MATRIX_FONT.t = MATRIX_FONT.T;

interface DotMatrixDisplayProps {
  text: string;
  animate: boolean;
}

const SCRAMBLE_MS = 700;
const SCRAMBLE_STEP_MS = 45;
const IDLE_SCRAMBLE_MS = 560;

/** Digits roll through random values, then lock in from left to right. */
function useScrambled(target: string, animate: boolean) {
  const [{ text, idle }, setFrame] = useState({ text: target, idle: false });
  const previous = useRef(target);
  const reduced = usePrefersReducedMotion();
  const canScramble = animate && !reduced;

  useEffect(() => {
    let frame = 0;
    let timer = 0;
    let cancelled = false;
    const digitIndexes = [...target].reduce<number[]>((indexes, char, index) => {
      if (/\d/.test(char)) indexes.push(index);
      return indexes;
    }, []);
    const idleIndexes = digitIndexes.slice(-3);
    const scheduleIdle = () => {
      if (!canScramble || cancelled || idleIndexes.length === 0) return;
      timer = window.setTimeout(
        () => {
          let start: number | undefined;
          const skip =
            idleIndexes.length === 3 && Math.random() < 0.5
              ? idleIndexes[Math.floor(Math.random() * 3)]
              : -1;
          let current = target;
          let last = -Infinity;
          const tick = (now: number) => {
            if (cancelled) return;
            start ??= now;
            if (now - start >= IDLE_SCRAMBLE_MS) {
              setFrame({ text: target, idle: false });
              scheduleIdle();
              return;
            }
            if (now - last >= 52) {
              last = now;
              current = current.replace(/\d/g, (digit, index) => {
                if (index === skip || !idleIndexes.includes(index)) return digit;
                const previous = Number(digit);
                const actual = Number(target[index]);
                const low = Math.min(previous, actual);
                const high = Math.max(previous, actual);
                let next = Math.floor(Math.random() * (low === high ? 9 : 8));
                if (next >= low) next++;
                if (low !== high && next >= high) next++;
                return String(next);
              });
              setFrame({ text: current, idle: true });
            }
            frame = requestAnimationFrame(tick);
          };
          frame = requestAnimationFrame(tick);
        },
        2600 + Math.floor(Math.random() * 1400),
      );
    };
    if (!canScramble) {
      previous.current = target;
      setFrame({ text: target, idle: false });
    } else if (previous.current === target) {
      scheduleIdle();
    } else {
      previous.current = target;
      const start = performance.now();
      let last = -Infinity;
      const tick = (now: number) => {
        if (cancelled) return;
        const progress = Math.min(1, (now - start) / SCRAMBLE_MS);
        if (progress === 1) {
          setFrame({ text: target, idle: false });
          scheduleIdle();
          return;
        }
        if (now - last >= SCRAMBLE_STEP_MS) {
          last = now;
          const locked = Math.floor(progress * target.length);
          setFrame({
            text: target.replace(/\d/g, (digit, index) =>
              index < locked ? digit : String(Math.floor(Math.random() * 10)),
            ),
            idle: false,
          });
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, canScramble]);

  return canScramble ? { text, idle } : { text: target, idle: false };
}

function DotMatrixDisplay({ text: value, animate }: DotMatrixDisplayProps) {
  const target = useRef<SVGSVGElement>(null);
  const sweep = useRef<SVGLinearGradientElement>(null);
  const widthRef = useRef(0);
  const motion = useFrameLoop(
    (time, delta) => {
      const offset = delta === 0 ? -1 : ((time / 7) % 1) * 1.4 - 0.7;
      sweep.current?.setAttribute("gradientTransform", `translate(${offset * widthRef.current})`);
    },
    { target, enabled: animate },
  );
  const { text, idle } = useScrambled(value, animate && motion === "running");
  const sweepId = useId();
  const { columns, moving, viewBoxWidth, viewBoxHeight } = useMemo(() => {
    const chars = text.split("");
    const cols: number[][] = [];
    const moving: boolean[] = [];

    cols.push([0, 0, 0, 0, 0, 0, 0]);

    chars.forEach((ch, idx) => {
      if (ch === " ") {
        cols.push([0, 0, 0, 0, 0, 0, 0]);
        cols.push([0, 0, 0, 0, 0, 0, 0]);
        return;
      }

      const glyph = MATRIX_FONT[ch] || MATRIX_FONT[ch.toUpperCase()] || MATRIX_FONT["0"];
      const glyphCols = glyph[0]?.length || 5;

      for (let c = 0; c < glyphCols; c++) {
        moving[cols.length] = idle && ch !== value[idx];
        const colData: number[] = [];
        for (let r = 0; r < 7; r++) {
          colData.push(glyph[r]?.[c] ?? 0);
        }
        cols.push(colData);
      }

      if (idx < chars.length - 1) {
        cols.push([0, 0, 0, 0, 0, 0, 0]);
      }
    });

    cols.push([0, 0, 0, 0, 0, 0, 0]);

    const dotRadius = 2.8;
    const dotGap = 7.5;
    const pad = 3;
    const width = (cols.length - 1) * dotGap + 2 * dotRadius + pad * 2;
    const height = (7 - 1) * dotGap + 2 * dotRadius + pad * 2;

    return { columns: cols, moving, viewBoxWidth: width, viewBoxHeight: height };
  }, [text, idle, value]);

  useEffect(() => {
    widthRef.current = viewBoxWidth;
  }, [viewBoxWidth]);

  const cell = 5.6;
  const dotGap = 7.5;
  const pad = 3;

  return (
    <span className="relative inline-block max-w-full select-none">
      <svg
        ref={target}
        data-matrix-motion={motion}
        viewBox={`0 0 ${viewBoxWidth.toFixed(1)} ${viewBoxHeight.toFixed(1)}`}
        className="size-auto h-16 w-auto max-w-full sm:h-20"
        aria-hidden="true"
      >
        <defs>
          {idle && (
            <filter id={`${sweepId}-roll`}>
              <feGaussianBlur stdDeviation="0 0.55" />
            </filter>
          )}
          <linearGradient
            ref={sweep}
            id={sweepId}
            gradientUnits="userSpaceOnUse"
            x2={viewBoxWidth}
            gradientTransform={`translate(${-viewBoxWidth})`}
          >
            <stop offset="30%" stopColor="var(--dither-ink)" />
            <stop offset="50%" stopColor="color-mix(in oklab, var(--dither-ink), var(--ink) 30%)" />
            <stop offset="70%" stopColor="var(--dither-ink)" />
          </linearGradient>
        </defs>
        <g
          className="inactive-dots"
          shapeRendering="crispEdges"
          fill={`url(#${sweepId}) var(--dither-ink)`}
          opacity={0.45}
        >
          {columns.map((col, c) =>
            col.map((_, r) => {
              const x = c * dotGap + pad;
              const y = r * dotGap + pad;
              return (
                <rect
                  key={`in-${c}-${r}`}
                  x={x.toFixed(1)}
                  y={y.toFixed(1)}
                  width={cell}
                  height={cell}
                />
              );
            }),
          )}
        </g>

        <g className="active-dots" shapeRendering="crispEdges" fill="var(--ink)">
          {columns.map((col, c) =>
            col.map((isLit, r) => {
              if (isLit !== 1) return null;
              if (moving[c]) return null;
              const x = c * dotGap + pad;
              const y = r * dotGap + pad;
              return (
                <rect
                  key={`act-${c}-${r}`}
                  x={x.toFixed(1)}
                  y={y.toFixed(1)}
                  width={cell}
                  height={cell}
                />
              );
            }),
          )}
          {idle && (
            <path
              key={text}
              className="matrix-idle-roll"
              filter={`url(#${sweepId}-roll)`}
              d={columns.reduce((path, col, c) => {
                if (!moving[c]) return path;
                col.forEach((lit, r) => {
                  if (lit)
                    path += `M${pad + c * dotGap} ${pad + r * dotGap}h${cell}v${cell}h-${cell}Z`;
                });
                return path;
              }, "")}
            />
          )}
        </g>
      </svg>
    </span>
  );
}

export const TOKEN_USAGE_PERIODS = [
  { id: "today", label: "Today", fullLabel: "Today" },
  { id: "24h", label: "24h", fullLabel: "Last 24 hours" },
  { id: "7d", label: "7D", fullLabel: "Last 7 days" },
  { id: "30d", label: "30D", fullLabel: "Last 30 days" },
];

export function TokenUsageCard({
  period,
  accounts,
}: {
  period: string;
  accounts: React.ReactNode;
}) {
  const { password } = useAuth();
  const [snapshot, setSnapshot] = useState<AggregatedTokenUsage | null>(null);
  const [failure, setFailure] = useState<{ period: string; message: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [displayCost, setDisplayCost] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const telemetryContext = useRef<HTMLDivElement>(null);
  const data = snapshot?.period === period ? snapshot : null;
  const hasData = data !== null;
  const error = failure?.period === period ? failure.message : null;
  const label = TOKEN_USAGE_PERIODS.find((item) => item.id === period)?.fullLabel ?? period;

  useEffect(() => {
    let request: AbortController | undefined;
    async function load() {
      if (document.hidden || request) return;
      const controller = new AbortController();
      request = controller;
      try {
        const result = await fetchTokenUsage(
          password || undefined,
          period,
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (result.nodes.length && result.nodes.every((node) => !node.online)) {
          throw new Error("No 9Router node reported usage.");
        }
        setSnapshot(result);
        setFailure(null);
      } catch (error) {
        if (!controller.signal.aborted) {
          setFailure({
            period,
            message: error instanceof Error ? error.message : "Usage request failed.",
          });
        }
      } finally {
        request = undefined;
      }
    }
    const initial = window.setTimeout(load, 0);
    const timer = window.setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      request?.abort();
    };
  }, [period, password, refresh]);

  const value = data
    ? displayCost
      ? `$${data.totalCost.toFixed(2)}`
      : formatTokens(data.totalTokens)
    : "—";
  useGSAP(
    () => {
      const trigger = panel.current;
      const target = telemetryContext.current;
      if (!trigger || !target) return;

      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const scroller = trigger.closest("#main-content");
        const scroll = {
          trigger,
          scroller: scroller ?? undefined,
          start: "top 95%",
          end: "top 30%",
          scrub: true,
        };

        gsap.fromTo(target, { opacity: 0.82 }, { opacity: 1, ease: "none", scrollTrigger: scroll });
      });
      return () => media.revert();
    },
    { dependencies: [hasData], revertOnUpdate: true },
  );

  const models = useMemo(
    () =>
      Object.entries(data?.byModel ?? {})
        .filter(([, stats]) => stats.requests > 0)
        .map(([name, stats]) => ({
          name,
          ...stats,
          tokens: stats.promptTokens + stats.completionTokens + stats.cachedTokens,
        }))
        .sort(
          (a, b) =>
            (displayCost ? b.cost - a.cost : b.tokens - a.tokens) || a.name.localeCompare(b.name),
        ),
    [data, displayCost],
  );

  return (
    <div
      ref={panel}
      className="grid min-w-0 items-start gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr]"
    >
      <div className="contents lg:max-xl:col-start-1 lg:max-xl:row-start-1 lg:max-xl:grid lg:max-xl:min-w-0 lg:max-xl:gap-4">
        <Reveal order={2} className="min-w-0 xl:col-start-1 xl:row-start-1">
          <DitherCard
            glow="bottom-right"
            color="--primary"
            reach={150}
            strength={0.22}
            interactive
            radius={16}
            className="min-w-0"
          >
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight">
                {displayCost
                  ? period === "today"
                    ? "Today's cost"
                    : "Cost"
                  : period === "today"
                    ? "Tokens used today"
                    : "Tokens used"}
              </h2>
              <div className="flex shrink-0 items-center">
                <Button
                  type="button"
                  variant="plain"
                  size="icon"
                  className="size-11 rounded-full text-muted-foreground hover:text-foreground motion-reduce:hidden"
                  aria-label={
                    motionPaused ? "Resume telemetry animation" : "Pause telemetry animation"
                  }
                  title={motionPaused ? "Resume animation" : "Pause animation"}
                  onClick={() => setMotionPaused((paused) => !paused)}
                >
                  {motionPaused ? (
                    <Play aria-hidden="true" strokeWidth={1.5} />
                  ) : (
                    <Pause aria-hidden="true" strokeWidth={1.5} />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="plain"
                  size="icon"
                  className="group size-11 rounded-full text-muted-foreground hover:text-foreground"
                  aria-label="Refresh telemetry"
                  onClick={() => setRefresh((value) => value + 1)}
                >
                  <RefreshCw
                    strokeWidth={1.5}
                    className="transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:rotate-180 motion-reduce:transition-none"
                  />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="relative flex flex-col items-start gap-3">
              {error && (
                <p role="status" className="text-sm text-muted-foreground">
                  {data ? "Showing last known usage. " : "Usage unavailable. "}
                  {error}
                </p>
              )}
              {!error && !data && (
                <p role="status" className="text-sm text-muted-foreground">
                  Loading usage…
                </p>
              )}
              {data?.nodes.some((node) => !node.online) && (
                <p role="status" className="text-sm text-muted-foreground">
                  Partial usage: a 9Router node is offline.
                </p>
              )}
              <Button
                type="button"
                variant="plain"
                disabled={!data}
                onClick={() => setDisplayCost((value) => !value)}
                className="group/swap h-auto w-fit max-w-full gap-2 rounded-lg bg-transparent p-1 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-transparent motion-safe:active:scale-[0.985] motion-reduce:transition-none"
                aria-label={
                  displayCost
                    ? `${value} USD. Show tokens`
                    : `${data?.totalTokens.toLocaleString() ?? "Unavailable"} tokens. Show cost`
                }
              >
                <span
                  data-matrix
                  className="min-w-0 origin-left transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/swap:scale-[1.018]"
                >
                  <DotMatrixDisplay text={value} animate={hasData && !motionPaused} />
                </span>
                <ArrowLeftRight
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/swap:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover/swap:rotate-180 [@media(hover:hover)_and_(pointer:fine)]:group-hover/swap:text-primary"
                />
              </Button>
              {hasData && (
                <div ref={telemetryContext} className="text-sm text-muted-foreground tabular-nums">
                  {label} · {data.totalRequests.toLocaleString()} requests
                  {displayCost ? " · USD" : ` · ${formatTokens(data.totalCachedTokens)} cached`}
                </div>
              )}
            </CardContent>
          </DitherCard>
        </Reveal>
        <Reveal
          order={3}
          className="min-w-0 max-lg:order-1 xl:col-start-2 xl:row-start-1 xl:row-span-3"
        >
          <RecentRequestsCard />
        </Reveal>
      </div>
      <div className="min-w-0 lg:col-start-2 lg:row-start-2 xl:col-start-1">
        <TokenHeatmapCard />
      </div>
      <Reveal order={4} className="min-w-0 lg:col-start-1 lg:row-start-2 xl:row-start-3">
        <DitherCard
          glow="top-right"
          color="--primary"
          reach={260}
          interactive
          radius={16}
          className="min-w-0"
        >
          <CardHeader>
            <h2 className="text-base font-semibold">
              {period === "today" ? "Models used today" : `Models used · ${label}`}
            </h2>
          </CardHeader>
          <CardContent className="relative min-w-0">
            <DitherScroll
              label="Model usage list"
              className="max-h-[min(20vh,24rem)] pb-12 lg:max-h-[min(37dvh,20rem)]"
            >
              {models.length ? (
                <ul className="group/list divide-y divide-border">
                  {models.map((model, index) => {
                    const maxMetric = displayCost ? models[0].cost : models[0].tokens;
                    const modelMetric = displayCost ? model.cost : model.tokens;
                    const barPercent = maxMetric > 0 ? (modelMetric / maxMetric) * 100 : 0;
                    return (
                      <li
                        key={model.name}
                        style={
                          {
                            "--row-order": Math.min(index, 8),
                            "--dither-hover-color": "var(--primary)",
                          } as React.CSSProperties
                        }
                        className="row-enter group/model dither-hover grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-2.5 transition-[opacity,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/list:[&:not(:hover)]:opacity-65"
                      >
                        <div className="min-w-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/model:translate-x-0.5">
                          <p className="wrap-anywhere text-sm font-medium">{model.name}</p>
                          <p className="text-xs text-muted-foreground transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover/model:text-foreground/80">
                            {model.requests.toLocaleString()} requests
                          </p>
                        </div>
                        <div className="text-right text-sm font-medium tabular-nums">
                          <span className="inline-block origin-right transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/model:scale-[1.05]">
                            {displayCost ? `$${model.cost.toFixed(4)}` : formatTokens(model.tokens)}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {displayCost ? "USD" : "tokens"}
                          </span>
                          <div
                            aria-hidden="true"
                            className="relative mt-1 h-1 w-24 max-w-full overflow-hidden rounded-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/model:scale-y-[1.4]"
                          >
                            <div
                              className="absolute inset-0 opacity-45"
                              style={fillStyle("dotted", { color: "grey", cell: 2 })}
                            />
                            <div
                              className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                              style={{
                                ...fillStyle("dotted", { color: "--primary", cell: 2 }),
                                transform: `translateX(${barPercent - 100}%)`,
                              }}
                            >
                              <span className="dither-bar-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full opacity-0 motion-reduce:hidden" />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {data
                    ? "No model requests reported for this period."
                    : error
                      ? "Model usage unavailable."
                      : "Waiting for usage data…"}
                </p>
              )}
            </DitherScroll>
            {models.length > 0 && <DitherFade size={36} color="--card" className="right-[33px]!" />}
          </CardContent>
        </DitherCard>
      </Reveal>
      <Reveal
        order={3}
        className="min-w-0 max-lg:order-2 lg:col-start-2 lg:row-start-1 xl:col-start-3 xl:row-span-3"
      >
        <section aria-labelledby="account-quota" className="min-w-0">
          {accounts}
        </section>
      </Reveal>
    </div>
  );
}
