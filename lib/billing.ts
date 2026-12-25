// Billing period and tier helpers shared by payment upload, admin review,
// and subscription activation.

export const BILLING_PERIODS = ['monthly', 'yearly'] as const;
export type BillingPeriodId = (typeof BILLING_PERIODS)[number];

export const PERIOD_MONTHS: Record<BillingPeriodId, number> = {
  monthly: 1,
  yearly: 12,
};

export const PERIOD_LABELS: Record<BillingPeriodId, string> = {
  monthly: 'Monthly',
  yearly: 'Yearly',
};

/** Paid plans a customer can buy with a manual payment. */
export const PAID_TIERS = ['pro', 'business'] as const;
export type PaidTier = (typeof PAID_TIERS)[number];

/**
 * Normalizes billing period for new requests.
 * Only 'monthly' and 'yearly' are supported; accepts 'annual'/'annually'/'12months'
 * as aliases for 'yearly'.
 */
export function normalizePeriod(value: string | null | undefined): BillingPeriodId | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === 'monthly' || v === 'month') return 'monthly';
  if (v === 'yearly' || v === 'year' || v === 'annual' || v === 'annually' || v === '12months') {
    return 'yearly';
  }
  return null;
}

/** Normalizes legacy periods from historical payment_proofs rows. */
export function normalizeLegacyPeriod(value: string | null | undefined): BillingPeriodId | null {
  const current = normalizePeriod(value);
  if (current) return current;
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === 'quarterly' || v === 'quarter' || v === '3months' || v === 'biannually' || v === 'biannual' || v === 'semiannual' || v === '6months') {
    return 'monthly';
  }
  return null;
}

/** Normalizes paid tiers including legacy names (byok/starter -> pro, team/enterprise -> business). */
export function normalizeTier(value: string | null | undefined): PaidTier | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === 'pro' || v === 'starter' || v === 'byok') return 'pro';
  if (v === 'business' || v === 'team' || v === 'enterprise') return 'business';
  return null;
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
    period: normalizeLegacyPeriod(periodMatch?.[1]),
    note: note || null,
  };
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}
