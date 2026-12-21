// Billing period helpers shared by the payment upload, admin review and
// subscription activation code.

export const BILLING_PERIODS = ['monthly', 'quarterly', 'biannually', 'annually'] as const;
export type BillingPeriodId = (typeof BILLING_PERIODS)[number];

export const PERIOD_MONTHS: Record<BillingPeriodId, number> = {
  monthly: 1,
  quarterly: 3,
  biannually: 6,
  annually: 12,
};

export const PERIOD_LABELS: Record<BillingPeriodId, string> = {
  monthly: 'Monthly',
  quarterly: '3 months',
  biannually: '6 months',
  annually: '12 months',
};

/** Paid plans a customer can buy with a manual payment. */
export const PAID_TIERS = ['byok', 'starter', 'pro', 'business'] as const;
export type PaidTier = (typeof PAID_TIERS)[number];

/** Accepts current ids plus older spellings ("annual", "biannual", "6months"). */
export function normalizePeriod(value: string | null | undefined): BillingPeriodId | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if ((BILLING_PERIODS as readonly string[]).includes(v)) return v as BillingPeriodId;
  if (v === 'annual' || v === 'yearly' || v === '12months') return 'annually';
  if (v === 'biannual' || v === 'semiannual' || v === '6months') return 'biannually';
  if (v === 'quarter' || v === '3months') return 'quarterly';
  if (v === 'month') return 'monthly';
  return null;
}

export function normalizeTier(value: string | null | undefined): PaidTier | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return (PAID_TIERS as readonly string[]).includes(v) ? (v as PaidTier) : null;
}

/**
 * Older payment proofs stored the choice inside notes as
 * "Plan: pro\nBilling Period: monthly\n<customer note>".
 */
export function parseLegacyProofNotes(notes: string | null | undefined): {
  tier: PaidTier | null;
  period: BillingPeriodId | null;
  note: string | null;
} {
  if (!notes) return { tier: null, period: null, note: null };
  const tierMatch = notes.match(/^Plan:\s*(\S+)\s*$/im);
  const periodMatch = notes.match(/^Billing Period:\s*(\S+)\s*$/im);
  const note = notes
    .replace(/^Plan:.*$/im, '')
    .replace(/^Billing Period:.*$/im, '')
    .trim();
  return {
    tier: normalizeTier(tierMatch?.[1]),
    period: normalizePeriod(periodMatch?.[1]),
    note: note || null,
  };
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}
