'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface PaymentProof {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  notes: string | null;
  status: string;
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
  reviewer: {
    id: string;
    email: string;
    name: string | null;
  } | null;
}

export default function AdminPaymentsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [paymentProofs, setPaymentProofs] = useState<PaymentProof[]>([]);
  const [filter, setFilter] = useState('pending');
  const [selectedProof, setSelectedProof] = useState<PaymentProof | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject'>('approve');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (!token || !userStr) {
      router.push('/login');
      return;
    }

    try {
      const user = JSON.parse(userStr);
      if (user.role !== 'admin') {
        router.push('/dashboard');
        return;
      }
    } catch {
      router.push('/login');
      return;
    }

    fetchPaymentProofs();
  }, [router, filter]);

  const fetchPaymentProofs = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/payment-proofs?status=${filter}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        setPaymentProofs(data.paymentProofs);
      }
    } catch (error) {
      console.error('Failed to fetch payment proofs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async () => {
    if (!selectedProof) return;

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/payment-proofs/${selectedProof.id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: reviewAction,
          comment: reviewComment,
        }),
      });

      if (res.ok) {
        setShowModal(false);
        setSelectedProof(null);
        setReviewComment('');
        fetchPaymentProofs();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to review payment');
      }
    } catch (error) {
      console.error('Review error:', error);
      alert('Failed to review payment');
    } finally {
      setSubmitting(false);
    }
  };

  const openReviewModal = (proof: PaymentProof, action: 'approve' | 'reject') => {
    setSelectedProof(proof);
    setReviewAction(action);
    setShowModal(true);
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400',
      approved: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400',
    };
    return styles[status as keyof typeof styles] || styles.pending;
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/admin" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn Admin
          </Link>
          <Link href="/admin" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Admin
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
            Payment Proofs
          </h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Review and approve payment submissions
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {['pending', 'approved', 'rejected', 'all'].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                filter === status
                  ? 'bg-[#2B2B6F] text-white'
                  : 'bg-white dark:bg-[#252540] text-[#74739E] dark:text-[#9493b8] hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e]'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block w-8 h-8 border-4 border-[#22AEAF] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : paymentProofs.length === 0 ? (
          <div className="bg-white dark:bg-[#252540] rounded-xl p-12 text-center">
            <p className="text-[#74739E] dark:text-[#9493b8]">
              No payment proofs found
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {paymentProofs.map((proof) => (
              <div
                key={proof.id}
                className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-1">
                      {proof.user.name || proof.user.email}
                    </h3>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {proof.user.email}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadge(proof.status)}`}>
                    {proof.status.toUpperCase()}
                  </span>
                </div>

                <div className="grid md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">Amount</p>
                    <p className="font-semibold text-[#2B2B6F] dark:text-white">
                      {proof.currency} {proof.amount}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">Payment Method</p>
                    <p className="font-semibold text-[#2B2B6F] dark:text-white">
                      {proof.paymentMethod}
                    </p>
                  </div>
                  {proof.transactionId && (
                    <div>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">Transaction ID</p>
                      <p className="font-mono text-sm text-[#2B2B6F] dark:text-white">
                        {proof.transactionId}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">Submitted</p>
                    <p className="text-sm text-[#2B2B6F] dark:text-white">
                      {new Date(proof.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {proof.notes && (
                  <div className="mb-4 p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">Notes:</p>
                    <p className="text-sm text-[#2B2B6F] dark:text-white">{proof.notes}</p>
                  </div>
                )}

                {proof.adminComment && (
                  <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <p className="text-sm text-blue-800 dark:text-blue-400 mb-1">Admin Comment:</p>
                    <p className="text-sm text-blue-900 dark:text-blue-300">{proof.adminComment}</p>
                    {proof.reviewer && (
                      <p className="text-xs text-blue-700 dark:text-blue-500 mt-2">
                        Reviewed by {proof.reviewer.name || proof.reviewer.email} on{' '}
                        {proof.reviewedAt && new Date(proof.reviewedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex gap-3">
                  <a
                    href={`/api/admin/payment-proofs/${proof.id}?token=${localStorage.getItem('token')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-[#74739E] text-white rounded-lg hover:bg-[#5f5d82] transition-all text-sm font-medium"
                  >
                    View Proof Image
                  </a>
                  
                  {proof.status === 'pending' && (
                    <>
                      <button
                        onClick={() => openReviewModal(proof, 'approve')}
                        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-all text-sm font-medium"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => openReviewModal(proof, 'reject')}
                        className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all text-sm font-medium"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Review Modal */}
      {showModal && selectedProof && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-4">
              {reviewAction === 'approve' ? 'Approve' : 'Reject'} Payment
            </h3>
            
            <div className="mb-4">
              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-2">
                User: {selectedProof.user.name || selectedProof.user.email}
              </p>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-2">
                Amount: {selectedProof.currency} {selectedProof.amount}
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
                Comment (Optional)
              </label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                rows={4}
                placeholder="Add a comment about this review..."
                className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowModal(false);
                  setReviewComment('');
                }}
                disabled={submitting}
                className="flex-1 px-4 py-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleReview}
                disabled={submitting}
                className={`flex-1 px-4 py-2 rounded-lg text-white transition-all ${
                  reviewAction === 'approve'
                    ? 'bg-green-500 hover:bg-green-600'
                    : 'bg-red-500 hover:bg-red-600'
                } disabled:opacity-50`}
              >
                {submitting ? 'Processing...' : reviewAction === 'approve' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
