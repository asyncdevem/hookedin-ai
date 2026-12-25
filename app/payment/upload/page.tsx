'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Copy, Check, Upload, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { getPlanById, getYearlyPriceFromMonthly } from '@/config/pricing';
import { normalizePeriod, normalizeTier, PERIOD_LABELS, type BillingPeriodId, type PaidTier } from '@/lib/billing';
import { Notice, Field, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';

interface PaymentSettings {
  bankName: string;
  accountHolderName: string;
  iban?: string;
  swiftBic?: string;
  accountNumber?: string;
  routingNumber?: string;
  country: string;
  currency: string;
  paypalEmail?: string;
  upiId?: string;
  additionalInfo?: string;
}

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function PaymentUploadPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [plan, setPlan] = useState<PaidTier>('pro');
  const [period, setPeriod] = useState<BillingPeriodId>('monthly');
  const [monthlyPrice, setMonthlyPrice] = useState(0);

  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      router.push('/login');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const p = normalizeTier(params.get('plan')) ?? 'pro';
    const per = normalizePeriod(params.get('period')) ?? 'monthly';
    setPlan(p);
    setPeriod(per);

    // Price from the live (admin-editable) pricing; config is the fallback.
    const apply = (price: number) => {
      setMonthlyPrice(price);
      const due = per === 'yearly' ? getYearlyPriceFromMonthly(price) : price;
      setAmount(String(due));
    };
    apply(getPlanById(p).monthlyPrice);
    fetch('/api/pricing')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const live = data?.pricing?.find((x: { id: string }) => x.id === p);
        if (live && typeof live.monthlyPrice === 'number') apply(live.monthlyPrice);
      })
      .catch(() => {});

    fetch('/api/payment/details')
      .then((res) => res.json())
      .then((data) => {
        if (data.available && data.settings) {
          setPaymentSettings(data.settings);
          setCurrency(data.settings.currency || 'USD');
        }
      })
      .catch(() => {})
      .finally(() => setSettingsLoaded(true));

    setReady(true);
  }, [router]);

  const total = period === 'yearly' ? getYearlyPriceFromMonthly(monthlyPrice) : monthlyPrice;
  const planName = getPlanById(plan).name;

  const copy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard can be blocked; the value is still selectable.
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!PROOF_TYPES.includes(file.type)) {
      setError('Upload a PNG, JPG or WebP screenshot.');
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      setError('The image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setProofImage(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!paymentMethod) return setError('Choose how you paid.');
    if (!(Number(amount) > 0)) return setError('Enter the amount you paid.');
    if (!proofImage) return setError('Add a screenshot of the payment.');

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('amount', amount);
      formData.append('currency', currency);
      formData.append('paymentMethod', paymentMethod);
      formData.append('transactionId', transactionId);
      formData.append('planTier', plan);
      formData.append('billingPeriod', period);
      formData.append('notes', notes);
      formData.append('proofImage', proofImage);

      const res = await fetch('/api/payment/upload-proof', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not submit the payment proof');
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit the payment proof');
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return null;

  const detailRow = (label: string, value: string | undefined, field: string, mono = false) =>
    value ? (
      <div className="flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
          <div className={cx('text-sm text-slate-900 dark:text-white break-all', mono && 'font-mono')}>{value}</div>
        </div>
        <button
          type="button"
          onClick={() => copy(value, field)}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          aria-label={`Copy ${label}`}
        >
          {copiedField === field ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
        </button>
      </div>
    ) : null;

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-5xl mx-auto">
          {success ? (
            <div className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-8 text-center">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" aria-hidden />
              <h1 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">Payment proof received</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                We will check it and activate {planName} ({PERIOD_LABELS[period].toLowerCase()}). Your current plan stays active until then.
              </p>
              <Link href="/dashboard" className={cx(buttonClass('primary'), 'mt-6')}>
                Back to dashboard
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Pay for {planName}</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Send the payment, then upload a screenshot. We activate the plan once the payment is confirmed.
                </p>
              </div>

              <div className="grid lg:grid-cols-5 gap-6 items-start">
                {/* Step 1: pay */}
                <section className="lg:col-span-2 space-y-4">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">
                          {planName} · {PERIOD_LABELS[period]}
                        </div>
                        <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">${total}</div>
                        {period === 'yearly' && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            2 months free (${monthlyPrice}/mo billed monthly)
                          </div>
                        )}
                      </div>
                      <Link href="/upgrade" className="text-sm text-[#0a66c2] hover:underline">
                        Change
                      </Link>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">1. Send the payment</h2>
                    {!settingsLoaded ? (
                      <div className="mt-3 h-24 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" aria-hidden />
                    ) : !paymentSettings ? (
                      <div className="mt-3">
                        <Notice tone="warning">
                          Payment details are not available right now.{' '}
                          <Link href="/contact" className="font-medium underline underline-offset-2">
                            Contact us
                          </Link>{' '}
                          and we will send them.
                        </Notice>
                      </div>
                    ) : (
                      <>
                        <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {detailRow('Bank', paymentSettings.bankName, 'bank')}
                          {detailRow('Account holder', paymentSettings.accountHolderName, 'holder')}
                          {detailRow('IBAN', paymentSettings.iban, 'iban', true)}
                          {detailRow('SWIFT / BIC', paymentSettings.swiftBic, 'swift', true)}
                          {detailRow('Account number', paymentSettings.accountNumber, 'account', true)}
                          {detailRow('Routing number', paymentSettings.routingNumber, 'routing', true)}
                          {detailRow('Country', paymentSettings.country, 'country')}
                          {detailRow('PayPal', paymentSettings.paypalEmail, 'paypal')}
                          {detailRow('UPI', paymentSettings.upiId, 'upi')}
                        </div>
                        {paymentSettings.additionalInfo && (
                          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap border-l-2 border-slate-200 dark:border-slate-700 pl-3">
                            {paymentSettings.additionalInfo}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </section>

                {/* Step 2: upload */}
                <form onSubmit={handleSubmit} noValidate className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">2. Upload the payment proof</h2>

                  {error && (
                    <Notice tone="error" onDismiss={() => setError('')}>
                      {error}
                    </Notice>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <Field label="Amount paid" htmlFor="pay-amount" required>
                        <input
                          id="pay-amount"
                          type="number"
                          inputMode="decimal"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          min="0"
                          step="0.01"
                          className={cx(inputClass, 'tabular-nums')}
                        />
                      </Field>
                    </div>
                    <Field label="Currency" htmlFor="pay-currency" required>
                      <select id="pay-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>
                        {['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  {currency !== 'USD' && (
                    <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">Prices are in USD. Pay the equivalent and enter what you sent.</p>
                  )}

                  <Field label="How did you pay?" htmlFor="pay-method" required>
                    <select id="pay-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
                      <option value="">Choose…</option>
                      {paymentSettings?.bankName && <option value="Bank Transfer">Bank transfer</option>}
                      {paymentSettings?.paypalEmail && <option value="PayPal">PayPal</option>}
                      {paymentSettings?.upiId && <option value="UPI">UPI</option>}
                      <option value="Wise">Wise</option>
                      <option value="Other">Other</option>
                    </select>
                  </Field>

                  <Field label="Transaction ID" htmlFor="pay-txn" hint="Optional, but it speeds up the check.">
                    <input
                      id="pay-txn"
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      className={cx(inputClass, 'font-mono')}
                    />
                  </Field>

                  <div>
                    <span className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                      Screenshot of the payment<span className="text-red-600 ml-0.5" aria-hidden>*</span>
                    </span>
                    <input
                      type="file"
                      accept={PROOF_TYPES.join(',')}
                      onChange={handleImageChange}
                      className="sr-only"
                      id="proof-image"
                    />
                    {imagePreview ? (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imagePreview} alt="Payment proof preview" className="w-20 h-20 rounded object-cover" />
                        <div className="flex-1 min-w-0 text-sm">
                          <div className="truncate text-slate-900 dark:text-white">{proofImage?.name}</div>
                          <label htmlFor="proof-image" className="text-[#0a66c2] hover:underline cursor-pointer">
                            Replace
                          </label>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="proof-image"
                        className="flex items-center justify-center gap-2 h-24 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400 hover:border-[#0a66c2] hover:text-[#0a66c2] cursor-pointer transition-colors"
                      >
                        <Upload className="w-4 h-4" aria-hidden />
                        Choose an image · PNG, JPG or WebP up to 5 MB
                      </label>
                    )}
                  </div>

                  <Field label="Note" htmlFor="pay-notes" hint="Optional">
                    <textarea id="pay-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={textareaClass} />
                  </Field>

                  <button type="submit" disabled={submitting} className={cx(buttonClass('primary'), 'w-full h-11')}>
                    {submitting ? 'Submitting…' : 'Submit payment proof'}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
