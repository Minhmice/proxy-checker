import { PROVIDER_LABEL, type AntigravityAccountState, type RotationProvider } from "@/lib/types";

export interface ProviderQuotaSummary {
  id: RotationProvider;
  name: string;
  total: number;
  known: number;
  unavailable: number;
  enabled: number;
  averagePercent: number | null;
}

export interface QuotaSummary {
  totalAccounts: number;
  knownCount: number;
  unavailableCount: number;
  enabledCount: number;
  averagePercent: number | null;
  providers: ProviderQuotaSummary[];
}

const PROVIDER_ORDER = Object.keys(PROVIDER_LABEL) as RotationProvider[];

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 100) return 100;
  return value;
}

export function isQuotaReadingKnown(
  account: Pick<AntigravityAccountState, "quotaAvailable" | "sessionPercentage">,
): boolean {
  return account.quotaAvailable === true && Number.isFinite(account.sessionPercentage);
}

export function computeQuotaSummary(
  accounts: Array<
    Pick<AntigravityAccountState, "provider" | "isActive" | "sessionPercentage" | "quotaAvailable">
  >,
): QuotaSummary {
  const totalAccounts = accounts.length;
  let globalKnownSum = 0;
  let globalKnownCount = 0;
  let enabledCount = 0;

  for (const acc of accounts) {
    if (acc.isActive) {
      enabledCount++;
    }
    if (isQuotaReadingKnown(acc)) {
      globalKnownSum += clampPercent(acc.sessionPercentage);
      globalKnownCount++;
    }
  }

  const globalUnavailable = totalAccounts - globalKnownCount;
  const globalAverage =
    globalKnownCount > 0 ? clampPercent(globalKnownSum / globalKnownCount) : null;

  const providers = PROVIDER_ORDER.flatMap((id) => {
    const list = accounts.filter((account) => (account.provider ?? "antigravity") === id);
    if (!list.length) return [];

    let provKnownSum = 0;
    let provKnownCount = 0;
    let provEnabled = 0;

    for (const acc of list) {
      if (acc.isActive) provEnabled++;
      if (isQuotaReadingKnown(acc)) {
        provKnownSum += clampPercent(acc.sessionPercentage);
        provKnownCount++;
      }
    }

    const provUnavailable = list.length - provKnownCount;
    const provAverage = provKnownCount > 0 ? clampPercent(provKnownSum / provKnownCount) : null;

    return [
      {
        id,
        name: PROVIDER_LABEL[id],
        total: list.length,
        known: provKnownCount,
        unavailable: provUnavailable,
        enabled: provEnabled,
        averagePercent: provAverage,
      },
    ];
  });

  return {
    totalAccounts,
    knownCount: globalKnownCount,
    unavailableCount: globalUnavailable,
    enabledCount,
    averagePercent: globalAverage,
    providers,
  };
}
