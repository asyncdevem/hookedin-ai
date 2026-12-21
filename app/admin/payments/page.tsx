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
  textareaClass,
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, errorMessage, formatDate, openWithAuth, tierLabel } from '@/lib/admin-client';

interface PaymentProof {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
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
  const { toast } = useAdminFeedback();
  const [filter, setFilter] = useState<Filter>('pending');
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [counts, setCounts] = useState<Counts>({ pending: 0, approved: 0, rejected: 0, all: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [review, setReview] = useState<{ proof: PaymentProof; action: 'approve' | 'reject' } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
  };

  const submitReview = async () => {
    if (!review) return;
    setSubmitting(true);
    try {
      const res = await adminFetch(`/api/admin/payment-proofs/${review.proof.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: review.action, comment: comment.trim() || null }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save review.'));
      toast(review.action === 'approve' ? 'Payment approved and plan activated' : 'Payment rejected');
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
                          onClick={() => setReview({ proof: p, action: 'approve' })}
                          className={buttonClass('success', 'sm')}
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => setReview({ proof: p, action: 'reject' })}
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
                disabled={submitting}
                className={buttonClass(review.action === 'approve' ? 'success' : 'danger')}
              >
                {submitting ? 'Saving…' : review.action === 'approve' ? 'Approve and activate' : 'Reject payment'}
              </button>
            </>
          }
        >
          {review.action === 'approve' && (
            <Notice tone="info">Approving activates the Pro plan for this customer for one month.</Notice>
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
