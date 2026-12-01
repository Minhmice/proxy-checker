# Account Quota Clarity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Account quota scannable while preserving the existing dither visual language and controls.

**Architecture:** Keep `AccountStatusCard` and its current quota calculations/API unchanged. Simplify visible copy and row density in that component; place low/unavailable attention styling on existing account rows so only actionable states receive motion. Details remain progressive disclosure.

**Tech Stack:** React, TypeScript, Tailwind CSS v4, existing DitherCard/DitherBar/DitherScroll components.

## Scope

- Keep provider summary, account list, switches, refresh/rotation actions, and accessibility semantics.
- Shorten repeated explanatory copy and move reset/error diagnostics into per-account disclosure.
- Preserve dither card, dither bars, row entrance, and scroll behavior.
- Add reduced-motion-safe attention effect for low/unavailable rows only.
- No API, data model, or rotation behavior changes.

## Tasks

- [ ] Add/update deterministic source-level UX assertions for concise header copy, progressive disclosure, and attention classes.
- [ ] Refine `src/components/account-status-card.tsx`: compact summary, concise row metadata, disclosure for reset/error details, and low/unavailable row attention styling.
- [ ] Run typecheck and focused quota/layout tests.
- [ ] Inspect rendered dashboard at desktop/mobile widths and confirm dither layers remain present; fix only regressions found.
