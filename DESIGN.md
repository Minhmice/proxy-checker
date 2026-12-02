---
name: Netnut Rotator
description: The Handoff — Netnut Rotator operator console.
colors:
  canvas: "#07090c"
  surface: "oklch(0.14 0.008 260)"
  surface-raised: "oklch(0.18 0.012 260)"
  ink: "oklch(0.98 0.005 260)"
  primary: "#ff5b22"
  on-primary: "#07090c"
  success: "oklch(0.76 0.18 145)"
  warning: "oklch(0.78 0.17 75)"
  destructive: "oklch(0.62 0.22 25)"
rounded: { card: "16px" }
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}" }
  card: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.card}" }
---

# Netnut Rotator · The Handoff

## Overview

Matte surfaces; Bayer dither for structure and data, not decoration.

### Brand: The Handoff

**Netnut Rotator** · Account rotation for 9Router. **Line:** “Confirm before you switch.” Use the line in introductions, not on routine controls. The promise is specific: confirm the incoming account before retiring the outgoing one. It is not an uptime guarantee.

**Voice:** Write like an operator handing over a shift. Name the observed state first, then the next action. Prefer “No eligible standby. Current account retained.” to “Rotation unsuccessful.” Never label a requested change as complete.

**Visual signature:** Two identical open jaws, half a turn apart. Each reaches into the other's open space without touching. Use signal orange (#FF5B22) on obsidian (#07090C); white or black alone also works. Reserve green for verified status, never for the brand itself. Keep dither in telemetry, outside the mark.

**Typesetting:** Set the name exactly as “Netnut Rotator”, in semibold system sans. Keep a gap of at least one jaw thickness around the mark; at 16–24 px use the symbol alone. Use the name beside it on sign-in and in expanded navigation.

Sources: `src/app/globals.css`, `src/components/dashboard-shell.css`, `src/components/ui/`.

## Colors

Orange actions and focus; dark text on orange. Neutral dither; labeled statuses.

## Typography

System sans, tabular mono, 5×7 telemetry.

## Layout

17.5rem sidebar, 4rem rail, mobile drawer; scroll tables internally.

## Elevation & Depth

Tonal layers, hairlines, small shadows.

## Shapes

16px cards, 12px panels. Clip decoration.

## Components

- Shadcn controls: visible focus, labels, mounted settings panels.
- Buttons use the dithercn Bayer bevel, semantic action colors, visible keyboard focus, and static state changes under reduced motion.
- Clip Grid Beam to tables. Sidebar click flame fades; quota expands above sign-out.
- Confirmed handoff: one Sonner flame below text, static under reduced motion.

## Do's and Don'ts

Keep keyboard access and 4.5:1 text contrast. Never fake quota or success. Avoid neon and persistent pulses.
