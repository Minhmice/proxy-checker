# Quota Summary & Aggregation Reference

minhmiceProxy computes quota aggregates across configured accounts (Antigravity and Codex).

## Aggregate Calculation Rules

1. **Known Readings Only:**
   - Quota averages (both global aggregate and per-provider) are computed strictly across accounts with **known, available readings** (`quotaAvailable === true` and `sessionPercentage` is a finite number).
   - Accounts with unavailable telemetry (`quotaAvailable === false` or non-finite readings) are **never assumed or counted as 0%**. They are excluded from the denominator when calculating average percentages to prevent misleading deflations.

2. **Valid Zero Semantics:**
   - An account with exhausted quota (`sessionPercentage === 0` and `quotaAvailable === true`) represents a **valid, observed zero**.
   - Valid zeros are included in the known count and in the average calculations.

3. **All Readings Unavailable:**
   - When no known readings exist (or all accounts have unavailable telemetry), the average is reported as `null` (`Quota unavailable`), not `0%`.

4. **Coverage Reporting:**
   - Quota cards and widgets display explicit coverage counts:
     - Global: `Coverage: X of Y accounts reading (Z enabled)`
     - Providers: `X of Y enabled · Z/Y readings`
   - Warnings indicate unavailable readings with clear separation from stale cache states.

## Shared Module

- Implementation: `src/lib/quota-summary.ts` (`computeQuotaSummary`, `isQuotaReadingKnown`).
- Test suite: `tests/quota-summary.test.ts`.
