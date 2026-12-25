'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  PageHeader,
  Panel,
  Badge,
  Tabs,
  Loading,
  EmptyState,
  Notice,
  Modal,
  Field,
  buttonClass,
  inputClass,
  textareaClass,
} from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';
import { adminFetch, errorMessage, formatDate, openWithAuth, tierLabel } from '@/lib/admin-client';
import {
  BILLING_PERIODS,
  PAID_TIERS,
  PERIOD_LABELS,
  type BillingPeriodId,
  type PaidTier,
} from '@/lib/billing';

interface PaymentProof {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  planTier: PaidTier | null;
  billingPeriod: BillingPeriodId | null;
  adminComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    subscriptionTier: string;
    subscriptionStatus: string;
  };
  reviewer: { id: string; email: string; name: string | null } | null;
}

type Filter = 'pending' | 'approved' | 'rejected' | 'all';
type Counts = Record<Filter, number>;

const STATUS_BADGE = {
  pending: <Badge tone="amber">Pending</Badge>,
  approved: <Badge tone="green">Approved</Badge>,
  rejected: <Badge tone="red">Rejected</Badge>,
};

function formatAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default function AdminPaymentsPage() {
  const { toast } = useFeedback();
  const [filter, setFilter] = useState<Filter>('pending');
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [counts, setCounts] = useState<Counts>({ pending: 0, approved: 0, rejected: 0, all: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [review, setReview] = useState<{ proof: PaymentProof; action: 'approve' | 'reject' } | null>(null);
  const [comment, setComment] = useState('');
  const [planTier, setPlanTier] = useState<PaidTier | ''>('');
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriodId | ''>('');
  const [submitting, setSubmitting] = useState(false);

  const openReview = (proof: PaymentProof, action: 'approve' | 'reject') => {
    setReview({ proof, action });
    setPlanTier(proof.planTier ?? '');
    setBillingPeriod(proof.billingPeriod ?? '');
  };

  const load = useCallback(async (status: Filter) => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch(`/api/admin/payment-proofs?status=${status}`);
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load payments.'));
      const data = await res.json();
      setProofs(data.paymentProofs ?? []);
      if (data.counts) setCounts(data.counts);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filter);
  }, [filter, load]);

  const viewProof = async (id: string) => {
    try {
      await openWithAuth(`/api/admin/payment-proofs/${id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not open proof.', 'error');
    }
  };

  const closeReview = () => {
    setReview(null);
    setComment('');
    setPlanTier('');
    setBillingPeriod('');
  };

  const submitReview = async () => {
    if (!review) return;
    setSubmitting(true);
    try {
      const res = await adminFetch(`/api/admin/payment-proofs/${review.proof.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: review.action,
          comment: comment.trim() || null,
          ...(review.action === 'approve' ? { planTier, billingPeriod } : {}),
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save review.'));
      toast(
        review.action === 'approve'
          ? `${tierLabel(planTier)} plan activated for ${review.proof.user.name || review.proof.user.email}`
          : 'Payment rejected'
      );
      closeReview();
      load(filter);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save review.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Payments" description="Manual payment proofs submitted by customers." />

      <div className="mb-4">
        <Tabs
          label="Filter payments"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'pending', label: 'Pending', count: counts.pending },
            { value: 'approved', label: 'Approved', count: counts.approved },
            { value: 'rejected', label: 'Rejected', count: counts.rejected },
            { value: 'all', label: 'All', count: counts.all },
          ]}
        />
      </div>

      {loading ? (
        <Loading label="Loading payments…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={() => load(filter)} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : proofs.length === 0 ? (
        <Panel padded={false}>
          <EmptyState
            title={filter === 'pending' ? 'Nothing to review' : 'No payments here'}
            description={filter === 'pending' ? 'New payment proofs will appear here.' : undefined}
          />
        </Panel>
      ) : (
        <ul className="space-y-3">
          {proofs.map((p) => (
            <li key={p.id}>
              <Panel>
                <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatAmount(p.amount, p.currency)}
                      </span>
                      {STATUS_BADGE[p.status] ?? <Badge>{p.status}</Badge>}
                    </div>
                    <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                      {p.user.name || p.user.email}
                      {p.user.name && <span className="text-slate-500 dark:text-slate-400"> · {p.user.email}</span>}
                    </div>

                    <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Method</dt>
                        <dd className="text-slate-900 dark:text-white">{p.paymentMethod}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Submitted</dt>
                        <dd className="text-slate-900 dark:text-white">{formatDate(p.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Paying for</dt>
                        <dd className="text-slate-900 dark:text-white">
                          {p.planTier ? (
                            <>
                              {tierLabel(p.planTier)}
                              {p.billingPeriod && <span className="text-slate-500"> · {PERIOD_LABELS[p.billingPeriod]}</span>}
                            </>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400">Not specified</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Current plan</dt>
                        <dd className="text-slate-900 dark:text-white">{tierLabel(p.user.subscriptionTier)}</dd>
                      </div>
                      {p.transactionId && (
                        <div className="min-w-0">
                          <dt className="text-xs text-slate-500 dark:text-slate-400">Transaction ID</dt>
                          <dd className="font-mono text-xs text-slate-900 dark:text-white break-all">{p.transactionId}</dd>
                        </div>
                      )}
                    </dl>

                    {p.notes && (
                      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                        <span className="text-slate-500 dark:text-slate-400">Customer note: </span>
                        {p.notes}
                      </p>
                    )}
                    {p.status !== 'pending' && (p.adminComment || p.reviewer) && (
                      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 border-l-2 border-slate-200 dark:border-slate-700 pl-3">
                        {p.adminComment && <span>{p.adminComment}</span>}
                        {p.reviewer && (
                          <span className="block text-xs text-slate-500 dark:text-slate-400">
                            Reviewed by {p.reviewer.name || p.reviewer.email}
                            {p.reviewedAt ? ` on ${formatDate(p.reviewedAt)}` : ''}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch lg:w-36 shrink-0">
                    <button onClick={() => viewProof(p.id)} className={buttonClass('secondary', 'sm')}>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                      View proof
                    </button>
                    {p.status === 'pending' && (
                      <>
                        <button
                          onClick={() => openReview(p, 'approve')}
                          className={buttonClass('success', 'sm')}
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => openReview(p, 'reject')}
                          className={buttonClass('secondary', 'sm')}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}

      {review && (
        <Modal
          title={review.action === 'approve' ? 'Approve payment' : 'Reject payment'}
          description={
            <>
              {formatAmount(review.proof.amount, review.proof.currency)} from{' '}
              {review.proof.user.name || review.proof.user.email}
            </>
          }
          onClose={closeReview}
          busy={submitting}
          footer={
            <>
              <button onClick={closeReview} disabled={submitting} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button
                onClick={submitReview}
                disabled={submitting || (review.action === 'approve' && (!planTier || !billingPeriod))}
                className={buttonClass(review.action === 'approve' ? 'success' : 'danger')}
              >
                {submitting ? 'Saving…' : review.action === 'approve' ? 'Approve and activate' : 'Reject payment'}
              </button>
            </>
          }
        >
          {review.action === 'approve' && (
            <>
              {!review.proof.planTier && (
                <Notice tone="warning">The customer did not specify a plan. Choose what this payment covers.</Notice>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Plan" htmlFor="review-plan" required>
                  <select
                    id="review-plan"
                    value={planTier}
                    onChange={(e) => setPlanTier(e.target.value as PaidTier)}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Choose…
                    </option>
                    {PAID_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {tierLabel(t)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Billing period" htmlFor="review-period" required>
                  <select
                    id="review-period"
                    value={billingPeriod}
                    onChange={(e) => setBillingPeriod(e.target.value as BillingPeriodId)}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Choose…
                    </option>
                    {BILLING_PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {PERIOD_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {planTier && billingPeriod && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Activates {tierLabel(planTier)} for {PERIOD_LABELS[billingPeriod].toLowerCase()}. Renewing the same active
                  plan extends it from the current end date. Monthly limits reset on the 1st of each UTC month.
                </p>
              )}
            </>
          )}
          <Field
            label={review.action === 'approve' ? 'Comment' : 'Reason for rejection'}
            htmlFor="review-comment"
            hint="Optional. Saved with the review record."
          >
            <textarea
              id="review-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className={textareaClass}
              placeholder={review.action === 'reject' ? 'e.g. Amount does not match the plan price' : ''}
            />
          </Field>
        </Modal>
      )}
    </>
  );
}
