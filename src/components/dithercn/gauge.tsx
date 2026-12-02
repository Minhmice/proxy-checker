"use client";

import { useId, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ComponentProps, RefObject } from "react";
import { animate } from "motion/react";

import {
  BloomGroup,
  cssColor,
  DitherPattern,
  FillPattern,
  readDitherCell,
  subscribeToTheme,
  usePrefersReducedMotion,
} from "@/lib/dither";
import type { Bloom, DitherColor, DitherMatrix, FillVariant } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * `half`: a 180° arc, open at the bottom. `dial`: 270°, like a speedometer.
 * `ring`: a full circle starting at the top.
 */
export type GaugeVariant = "half" | "dial" | "ring";

export type GaugeProps = Omit<ComponentProps<"div">, "children"> & {
  /** The reading, between `min` and `max`. */
  value: number;
  /** What is measured. Shown under the value and used as the accessible name. */
  label: string;
  /** Default 0. */
  min?: number;
  /** Default 100. */
  max?: number;
  /** Arc shape. Default `"half"`. */
  variant?: GaugeVariant;
  /** Width of the gauge in CSS pixels. Default 220. */
  size?: number;
  /** Number of blocks the arc is split into. Default 28 (half), 36 (dial), 48 (ring). */
  segments?: number;
  /** Shown after the value, such as `"%"` or `" ms"`. */
  unit?: string;
  /** `Intl.NumberFormat` options for the value. Default: up to one decimal. */
  format?: Intl.NumberFormatOptions;
  /** Show `min` and `max` under the ends of the arc. Default true, except for `ring`. */
  showRange?: boolean;
  /** Colour of the value arc: a palette name or any CSS colour. Default `ink`. */
  color?: DitherColor;
  /** Colour of the empty track, drawn faint. Default: `color`. */
  trackColor?: DitherColor;
  /**
   * Texture of the filled blocks. `gradient`: the block at the value is
   * solid and each one behind it a step lighter. `dotted`, `hatched` and
   * `solid` fill evenly, with the block at the value solid. Default `gradient`.
   */
  fill?: FillVariant;
  /** Soft glow in `color` behind the filled blocks: `off`, `low` or `high`. Default `off`. */
  bloom?: Bloom;
  /** Fill the blocks in one by one on mount. Default true; off under reduced motion. */
  animate?: boolean;
  /** Gradient only: threshold matrix. Default `"bayer4"`. */
  matrix?: DitherMatrix;
  /** Cell size in CSS pixels. Default `--dither-cell`. */
  cell?: number;
  /** Enable interactive hover calibration wave and pointer-proximity arc probe. */
  interactive?: boolean;
};

interface Sweep {
  start: number;
  span: number;
  segments: number;
}

const SWEEPS = {
  dial: { segments: 36, span: 270, start: -135 },
  half: { segments: 28, span: 180, start: -90 },
  ring: { segments: 48, span: 360, start: 0 },
} as const satisfies Record<GaugeVariant, Sweep>;

/** The block at the value is solid; each one behind it is a step lighter. */
const HEAD_FALLOFF = 1 / 16;
const TAIL_LEVEL = 9 / 16;
const GAP_PX = 2;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number) => Math.round(value * 100) / 100;

/** `cell`, or `--dither-cell` as it applies to the element. 3 on the server. */
const useCellSize = (ref: RefObject<Element | null>, cell?: number) =>
  useSyncExternalStore(
    subscribeToTheme,
    () => cell ?? readDitherCell(ref.current),
    () => cell ?? 3,
  );

interface Ring {
  cx: number;
  cy: number;
  inner: number;
  outer: number;
}

/** A point at `degrees` clockwise from 12 o'clock. */
const polar = (cx: number, cy: number, radius: number, degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  return `${round(cx + radius * Math.sin(radians))} ${round(cy - radius * Math.cos(radians))}`;
};

/** An annular sector from `from` to `to` degrees. */
const sector = ({ cx, cy, inner, outer }: Ring, from: number, to: number) => {
  const large = to - from > 180 ? 1 : 0;
  return [
    `M${polar(cx, cy, outer, from)}`,
    `A${outer} ${outer} 0 ${large} 1 ${polar(cx, cy, outer, to)}`,
    `L${polar(cx, cy, inner, to)}`,
    `A${inner} ${inner} 0 ${large} 0 ${polar(cx, cy, inner, from)}`,
    "Z",
  ].join("");
};

interface Block {
  from: number;
  to: number;
  index: number;
}

/** The arc: faint track blocks, bloom, then the filled blocks. */
const GRADIENT_LEVELS = Array.from({ length: 8 }, (_, i) => (9 + i) / 16).filter((l) => l < 1);

/** The arc: faint track blocks, bloom, then the filled blocks. */
const Arc = ({
  ring,
  blocks,
  active,
  filled,
  size,
  height,
  fill,
  color,
  trackColor,
  bloom,
  matrix,
  cellSize,
  prefix,
  svgRef,
  blockRefs,
  bloomRefs,
  trackRefs,
}: {
  ring: Ring;
  blocks: readonly Block[];
  active: number;
  filled: number;
  size: number;
  height: number;
  fill: FillVariant;
  color: DitherColor;
  trackColor: DitherColor;
  bloom: Bloom;
  matrix: DitherMatrix;
  cellSize: number;
  prefix: string;
  svgRef: RefObject<SVGSVGElement | null>;
  blockRefs: RefObject<(SVGPathElement | null)[]>;
  bloomRefs: RefObject<(SVGPathElement | null)[]>;
  trackRefs: RefObject<(SVGPathElement | null)[]>;
}) => {
  const levelFor = (index: number, currentActive: number) =>
    Math.max(TAIL_LEVEL, 1 - (currentActive - 1 - index) * HEAD_FALLOFF);
  const levelId = (level: number) => `${prefix}-${Math.round(level * 16)}`;
  const fillOf = (index: number, currentActive: number) => {
    if (index === currentActive - 1 || fill === "solid") {
      return cssColor(color);
    }
    return fill === "gradient"
      ? `url(#${levelId(levelFor(index, currentActive))})`
      : `url(#${prefix}-texture)`;
  };
  // The block at the value steps out by a cell, like a needle.
  const head: Ring = { ...ring, outer: ring.outer + cellSize };
  const pathOf = ({ from, index, to }: Block, currentActive: number, currentFilled: number) => {
    const partial = index === currentActive - 1 ? currentFilled - index : 1;
    const end = from + (to - from) * clamp01(partial);
    return sector(index === currentActive - 1 ? head : ring, from, Math.max(end, from + 0.5));
  };
  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      width={size}
      height={height}
      viewBox={`0 0 ${size} ${height}`}
      className="block overflow-visible"
    >
      <defs>
        {fill === "dotted" || fill === "hatched" ? (
          <FillPattern id={`${prefix}-texture`} fill={fill} color={color} cell={cellSize} />
        ) : null}
        {fill === "gradient"
          ? GRADIENT_LEVELS.map((level) => (
              <DitherPattern
                key={level}
                id={levelId(level)}
                level={level}
                matrix={matrix}
                cell={cellSize}
                color={color}
              />
            ))
          : null}
      </defs>
      <g
        className="transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:opacity-80 [@media(hover:hover)_and_(pointer:fine)]:group-hover/gauge:opacity-100"
        style={{
          fill: `color-mix(in oklab, ${cssColor(trackColor)} 16%, transparent)`,
        }}
      >
        {blocks.map(({ from, index, to }) => (
          <path
            key={index}
            ref={(el) => {
              trackRefs.current[index] = el;
            }}
            d={sector(ring, from, to)}
          />
        ))}
      </g>
      <BloomGroup bloom={bloom} fill={cssColor(color)}>
        {blocks.map((block) => {
          const lit = block.index < active;
          return (
            <path
              key={block.index}
              ref={(el) => {
                bloomRefs.current[block.index] = el;
              }}
              d={lit ? pathOf(block, active, filled) : sector(ring, block.from, block.to)}
              style={{ opacity: lit ? 1 : 0 }}
            />
          );
        })}
      </BloomGroup>
      {blocks.map((block) => {
        const lit = block.index < active;
        return (
          <path
            key={block.index}
            ref={(el) => {
              blockRefs.current[block.index] = el;
            }}
            d={lit ? pathOf(block, active, filled) : sector(ring, block.from, block.to)}
            fill={lit ? fillOf(block.index, active) : cssColor(color)}
            shapeRendering="crispEdges"
            style={{ opacity: lit ? 1 : 0 }}
          />
        );
      })}
    </svg>
  );
};

/** The reading and label, in the middle of the arc. */
const Reading = ({
  variant,
  size,
  readout,
  label,
  readoutRef,
}: {
  variant: GaugeVariant;
  size: number;
  readout: string;
  label: string;
  readoutRef: RefObject<HTMLSpanElement | null>;
}) => (
  <div
    aria-hidden="true"
    className={cn(
      "pointer-events-none absolute inset-x-0 flex flex-col items-center",
      variant === "half" ? "bottom-0" : "-translate-y-1/2",
    )}
    style={variant === "half" ? undefined : { top: size / 2 }}
  >
    <span
      ref={readoutRef}
      className="text-foreground origin-center leading-none font-semibold tracking-tight tabular-nums transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/gauge:scale-[1.05]"
      style={{ fontSize: Math.round(size * 0.15) }}
    >
      {readout}
    </span>
    <span className="text-muted-foreground mt-1.5 max-w-[80%] truncate text-xs transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover/gauge:text-foreground/90">
      {label}
    </span>
  </div>
);

/** Block geometry for a gauge `size` px wide. */
const layoutGauge = ({
  variant,
  size,
  segments,
  cellSize,
  ratio,
}: {
  variant: GaugeVariant;
  size: number;
  segments: number | undefined;
  cellSize: number;
  ratio: number;
}) => {
  const sweep = SWEEPS[variant];
  const count = Math.max(2, Math.round(segments ?? sweep.segments));
  // Thickness and radii snap to whole cells so the blocks stay crisp.
  const thickness = Math.max(2, Math.round((size * 0.12) / cellSize)) * cellSize;
  // Leave a cell outside the arc for the head block to step into.
  const outer = size / 2 - 1 - cellSize;
  const ring: Ring = {
    cx: size / 2,
    cy: size / 2,
    inner: outer - thickness,
    outer,
  };
  // The dial's ends sit 45° below the centre, so it needs less than a full circle.
  const heights = {
    dial: size / 2 + (outer + cellSize) * Math.SQRT1_2,
    half: size / 2,
    ring: size,
  } as const satisfies Record<GaugeVariant, number>;
  // Distance between the centres of the two ends, for the min/max labels.
  const middle = outer - thickness / 2;
  const rangeWidth = 2 * middle * Math.sin((sweep.span * Math.PI) / 360) + thickness;
  const step = sweep.span / count;
  const gap = (GAP_PX / middle) * (180 / Math.PI);
  const filled = ratio * count;
  const blocks = Array.from({ length: count }, (_, index) => ({
    from: sweep.start + index * step + gap / 2,
    index,
    to: sweep.start + (index + 1) * step - gap / 2,
  }));
  return {
    active: Math.ceil(filled - 1e-6),
    blocks,
    filled,
    height: heights[variant],
    rangeWidth,
    ring,
    thickness,
  };
};

/**
 * A radial gauge built from dithered blocks. Blocks up to the value fill
 * in over a faint track, and the block at the value is solid and steps
 * out by a cell like a needle. The reading sits in the middle. Exposed to
 * assistive technology as a meter.
 */
export const Gauge = ({
  value,
  label,
  min = 0,
  max = 100,
  variant = "half",
  size = 220,
  segments,
  unit = "",
  format = { maximumFractionDigits: 1 },
  showRange = variant !== "ring",
  color = "ink",
  trackColor,
  fill = "gradient",
  bloom = "off",
  animate: animateProp = true,
  matrix = "bayer4",
  cell,
  interactive = false,
  className,
  style,
  ...props
}: GaugeProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const blockRefs = useRef<(SVGPathElement | null)[]>([]);
  const bloomRefs = useRef<(SVGPathElement | null)[]>([]);
  const trackRefs = useRef<(SVGPathElement | null)[]>([]);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const currentValRef = useRef<number | null>(null);
  const hoverIdxRef = useRef<number | null>(null);
  const paintFrameRef = useRef<((raw: number) => void) | null>(null);
  const hasMountedRef = useRef(false);
  const reducedMotion = usePrefersReducedMotion();
  const cellSize = useCellSize(ref, cell);
  const prefix = `gauge${useId().replaceAll(/[^a-zA-Z0-9]/g, "")}`;
  const clamped = Math.min(max, Math.max(min, value));
  const ratio = clamp01((clamped - min) / Math.max(max - min, 1e-9));
  const formatKey = JSON.stringify(format);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const formatter = useMemo(() => new Intl.NumberFormat("en-US", format), [formatKey]);
  const readout = `${formatter.format(clamped)}${unit}`;
  const layout = useMemo(
    () => layoutGauge({ cellSize, ratio, segments, size, variant }),
    [cellSize, ratio, segments, size, variant],
  );

  useLayoutEffect(() => {
    const span = Math.max(max - min, 1e-9);
    const head: Ring = { ...layout.ring, outer: layout.ring.outer + cellSize };
    const levelId = (level: number) => `${prefix}-${Math.round(level * 16)}`;
    const fillFor = (index: number, currentActive: number) => {
      if (index === currentActive - 1 || fill === "solid") {
        return cssColor(color);
      }
      if (fill === "gradient") {
        const level = Math.max(TAIL_LEVEL, 1 - (currentActive - 1 - index) * HEAD_FALLOFF);
        return `url(#${levelId(level)})`;
      }
      return `url(#${prefix}-texture)`;
    };

    const paintFrame = (raw: number) => {
      const val = Math.min(max, Math.max(min, raw));
      currentValRef.current = val;
      const r = clamp01((val - min) / span);
      const filled = r * layout.blocks.length;
      const active = Math.ceil(filled - 1e-6);
      const hoverIdx = hoverIdxRef.current;

      if (readoutRef.current) {
        readoutRef.current.textContent = `${formatter.format(val)}${unit}`;
      }

      for (const block of layout.blocks) {
        const el = blockRefs.current[block.index];
        const bloomEl = bloomRefs.current[block.index];
        const trackEl = trackRefs.current[block.index];
        const dist = hoverIdx === null ? 99 : Math.abs(block.index - hoverIdx);

        if (trackEl) {
          if (hoverIdx !== null && block.index >= active && dist <= 1) {
            const boostRing: Ring = {
              ...layout.ring,
              outer: layout.ring.outer + (dist === 0 ? cellSize * 0.65 : cellSize * 0.25),
            };
            trackEl.setAttribute("d", sector(boostRing, block.from, block.to));
            trackEl.style.opacity = dist === 0 ? "1" : "0.65";
            trackEl.style.fill =
              dist === 0
                ? `color-mix(in oklab, ${cssColor(trackColor ?? color)} 46%, transparent)`
                : `color-mix(in oklab, ${cssColor(trackColor ?? color)} 28%, transparent)`;
          } else {
            trackEl.setAttribute("d", sector(layout.ring, block.from, block.to));
            trackEl.style.opacity = "";
            trackEl.style.fill = "";
          }
        }

        if (block.index < active) {
          const partial = block.index === active - 1 ? filled - block.index : 1;
          const end = block.from + (block.to - block.from) * clamp01(partial);
          const hoverExtra = dist === 0 ? cellSize * 0.9 : dist === 1 ? cellSize * 0.4 : 0;
          const targetRing: Ring = {
            ...layout.ring,
            outer: (block.index === active - 1 ? head.outer : layout.ring.outer) + hoverExtra,
          };
          const d = sector(targetRing, block.from, Math.max(end, block.from + 0.5));
          if (el) {
            el.setAttribute("d", d);
            el.setAttribute("fill", dist === 0 ? cssColor(color) : fillFor(block.index, active));
            el.style.opacity = "1";
          }
          if (bloomEl) {
            bloomEl.setAttribute("d", d);
            bloomEl.style.opacity = "1";
          }
        } else {
          if (el) el.style.opacity = "0";
          if (bloomEl) bloomEl.style.opacity = "0";
        }
      }
    };
    paintFrameRef.current = paintFrame;

    if (!animateProp || reducedMotion) {
      hasMountedRef.current = true;
      paintFrame(clamped);
      return;
    }

    const isFirst = !hasMountedRef.current;
    hasMountedRef.current = true;
    const from = isFirst ? min : (currentValRef.current ?? clamped);

    paintFrame(from);

    if (!isFirst && Math.abs(clamped - from) < 1e-4) {
      paintFrame(clamped);
      return;
    }

    let controls: { stop: () => void } | undefined;
    const startSweep = () => {
      controls = animate(from, clamped, {
        type: "spring",
        duration: isFirst ? 0.85 : 0.65,
        bounce: 0,
        onUpdate: paintFrame,
        onComplete: () => paintFrame(clamped),
      });
    };

    if (!isFirst && Math.abs(clamped - from) >= 0.1 && readoutRef.current?.animate) {
      readoutRef.current.animate(
        [
          { transform: "scale(1.045)", opacity: 0.85 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }

    if (isFirst && size > 64) {
      const timer = window.setTimeout(startSweep, 90);
      return () => {
        window.clearTimeout(timer);
        controls?.stop();
      };
    }

    startSweep();
    return () => {
      controls?.stop();
    };
  }, [
    animateProp,
    cellSize,
    clamped,
    color,
    fill,
    formatter,
    layout,
    max,
    min,
    prefix,
    reducedMotion,
    size,
    unit,
    trackColor,
  ]);

  const canHoverProbe = () =>
    interactive &&
    !reducedMotion &&
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const handlePointerEnter = () => {
    if (!canHoverProbe()) return;
    const val = currentValRef.current ?? clamped;
    const r = clamp01((val - min) / Math.max(max - min, 1e-9));
    const active = Math.ceil(r * layout.blocks.length - 1e-6);
    for (let i = 0; i < active; i++) {
      const el = blockRefs.current[i];
      el?.animate([{ opacity: 1 }, { opacity: 0.48 }, { opacity: 1 }], {
        duration: 240,
        delay: Math.min(220, i * 10),
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!canHoverProbe() || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = ((event.clientX - rect.left) / rect.width) * size;
    const py = ((event.clientY - rect.top) / rect.height) * layout.height;
    const dx = px - layout.ring.cx;
    const dy = py - layout.ring.cy;
    const distR = Math.hypot(dx, dy);

    if (distR < layout.ring.inner * 0.35 || distR > layout.ring.outer + cellSize * 6) {
      if (hoverIdxRef.current !== null) {
        hoverIdxRef.current = null;
        paintFrameRef.current?.(currentValRef.current ?? clamped);
      }
      return;
    }

    const rawAngle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const count = layout.blocks.length;
    let idx: number | null = null;
    if (variant === "half") {
      if (dy <= 16) {
        const a = Math.min(90, Math.max(-90, rawAngle));
        idx = Math.min(count - 1, Math.max(0, Math.floor(((a + 90) / 180) * count)));
      }
    } else if (variant === "dial") {
      if (Math.abs(rawAngle) <= 145) {
        const a = Math.min(135, Math.max(-135, rawAngle));
        idx = Math.min(count - 1, Math.max(0, Math.floor(((a + 135) / 270) * count)));
      }
    } else {
      const a = (rawAngle + 360) % 360;
      idx = Math.min(count - 1, Math.max(0, Math.floor((a / 360) * count)));
    }

    if (idx !== hoverIdxRef.current) {
      hoverIdxRef.current = idx;
      paintFrameRef.current?.(currentValRef.current ?? clamped);
    }
  };

  const handlePointerLeave = () => {
    if (hoverIdxRef.current !== null) {
      hoverIdxRef.current = null;
      paintFrameRef.current?.(currentValRef.current ?? clamped);
    }
  };

  return (
    <div
      ref={ref}
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={clamped}
      aria-valuetext={readout}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative inline-flex flex-col items-center",
        interactive && "group/gauge cursor-crosshair",
        className,
      )}
      style={{ width: size, ...style }}
      {...props}
    >
      <div className="relative" style={{ height: layout.height, width: size }}>
        <Arc
          ring={layout.ring}
          blocks={layout.blocks}
          active={layout.active}
          filled={layout.filled}
          size={size}
          height={layout.height}
          fill={fill}
          color={color}
          trackColor={trackColor ?? color}
          bloom={bloom}
          matrix={matrix}
          cellSize={cellSize}
          prefix={prefix}
          svgRef={svgRef}
          blockRefs={blockRefs}
          bloomRefs={bloomRefs}
          trackRefs={trackRefs}
        />
        <Reading
          variant={variant}
          size={size}
          readout={readout}
          label={label}
          readoutRef={readoutRef}
        />
      </div>
      {showRange ? (
        <div
          aria-hidden="true"
          className="text-muted-foreground mt-1.5 flex justify-between font-mono text-[0.6875rem] tabular-nums"
          style={{ width: layout.rangeWidth }}
        >
          <span className="text-center" style={{ width: layout.thickness }}>
            {formatter.format(min)}
          </span>
          <span className="text-center" style={{ width: layout.thickness }}>
            {formatter.format(max)}
          </span>
        </div>
      ) : null}
    </div>
  );
};
