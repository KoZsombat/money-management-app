export type AffordVerdict = 'yes' | 'careful' | 'no';

export type AffordabilityResult = {
  verdict: AffordVerdict;
  amountMinor: number;
  remainingMinor: number;
  shortByMinor: number;
  dailyRemainingMinor: number;
  windowDays: number;
};

/**
 * "Can I afford this?" against safe-to-spend. Spending more than the figure is
 * `no`; leaving under 20% of it is `careful`; otherwise `yes`.
 */
export function checkAffordability(
  safeToSpendMinor: number,
  amountMinor: number,
  windowDays = 30,
): AffordabilityResult {
  const remainingMinor = safeToSpendMinor - amountMinor;
  const shortByMinor = Math.max(0, -remainingMinor);
  let verdict: AffordVerdict;
  if (amountMinor > safeToSpendMinor) {
    verdict = 'no';
  } else if (safeToSpendMinor > 0 && remainingMinor / safeToSpendMinor < 0.2) {
    verdict = 'careful';
  } else {
    verdict = 'yes';
  }
  return {
    verdict,
    amountMinor,
    remainingMinor,
    shortByMinor,
    dailyRemainingMinor:
      remainingMinor > 0 ? Math.floor(remainingMinor / windowDays) : 0,
    windowDays,
  };
}
