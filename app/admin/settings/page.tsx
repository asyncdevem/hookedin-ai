'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Panel,
  Loading,
  Notice,
  Field,
  buttonClass,
  inputClass,
  textareaClass,
  cx,
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, errorMessage } from '@/lib/admin-client';

interface PaymentSettings {
  id?: string;
  bankName: string;
  accountHolderName: string;
  iban: string;
  swiftBic: string;
  accountNumber: string;
  routingNumber: string;
  country: string;
  currency: string;
  paypalEmail: string;
  upiId: string;
  additionalInfo: string;
  isActive: boolean;
}

const EMPTY: PaymentSettings = {
  bankName: '',
  accountHolderName: '',
  iban: '',
  swiftBic: '',
  accountNumber: '',
  routingNumber: '',
  country: '',
  currency: 'USD',
  paypalEmail: '',
  upiId: '',
  additionalInfo: '',
  isActive: true,
};

/** API may return nulls for optional columns; inputs need strings. */
function normalize(s: Partial<Record<keyof PaymentSettings, unknown>>): PaymentSettings {
  const out = { ...EMPTY };
  for (const key of Object.keys(EMPTY) as Array<keyof PaymentSettings>) {
    const v = s[key];
    if (key === 'isActive') out.isActive = v === undefined ? true : Boolean(v);
    else if (v !== null && v !== undefined) (out[key] as string) = String(v);
  }
  if (typeof s.id === 'string') out.id = s.id;
  return out;
}

export default function AdminPaymentDetailsPage() {
  const { toast } = useAdminFeedback();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<PaymentSettings>(EMPTY);
  const [settings, setSettings] = useState<PaymentSettings>(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/payment-settings');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load payment details.'));
      const data = await res.json();
      const next = data.settings ? normalize(data.settings) : EMPTY;
      setSaved(next);
      setSettings(next);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load payment details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof PaymentSettings>(key: K, value: PaymentSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const dirty = useMemo(() => JSON.stringify(settings) !== JSON.stringify(saved), [settings, saved]);
  const missing = !settings.bankName.trim() || !settings.accountHolderName.trim() || !settings.country.trim();

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/payment-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save payment details.'));
      const data = await res.json().catch(() => ({}));
      const next = data.settings ? normalize(data.settings) : settings;
      setSaved(next);
      setSettings(next);
      toast('Payment details saved');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save payment details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const text = (
    key: Exclude<keyof PaymentSettings, 'isActive' | 'id'>,
    label: string,
    opts: { placeholder?: string; hint?: string; required?: boolean; mono?: boolean; upper?: boolean; type?: string } = {}
  ) => (
    <Field label={label} htmlFor={`ps-${key}`} hint={opts.hint} required={opts.required}>
      <input
        id={`ps-${key}`}
        type={opts.type ?? 'text'}
        value={settings[key]}
        onChange={(e) => set(key, opts.upper ? e.target.value.toUpperCase() : e.target.value)}
        placeholder={opts.placeholder}
        className={cx(inputClass, opts.mono && 'font-mono')}
        autoComplete="off"
      />
    </Field>
  );

  if (loading) {
    return (
      <>
        <PageHeader title="Payment details" />
        <Loading label="Loading payment details…" />
      </>
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Payment details"
        description="Shown to customers on the payment upload page so they can pay manually."
      />

      {loadError && (
        <div className="mb-4">
          <Notice tone="error">
            {loadError}{' '}
            <button onClick={load} className="font-medium underline underline-offset-2">
              Try again
            </button>
          </Notice>
        </div>
      )}

      {!settings.isActive && (
        <div className="mb-4">
          <Notice tone="warning">Payment details are hidden from customers. They cannot pay manually until you show them again.</Notice>
        </div>
      )}

      <div className="space-y-4">
        <Panel title="Bank account">
          <div className="grid sm:grid-cols-2 gap-4">
            {text('bankName', 'Bank name', { required: true, placeholder: 'e.g. Chase Bank' })}
            {text('accountHolderName', 'Account holder', { required: true, placeholder: 'Name on the account' })}
            {text('iban', 'IBAN', { mono: true, upper: true, placeholder: 'GB29 NWBK 6016 1331 9268 19', hint: 'For international transfers' })}
            {text('swiftBic', 'SWIFT / BIC', { mono: true, upper: true, placeholder: 'CHASUS33' })}
            {text('accountNumber', 'Account number', { mono: true, placeholder: '1234567890' })}
            {text('routingNumber', 'Routing number', { mono: true, placeholder: '021000021', hint: 'US accounts only' })}
            {text('country', 'Country', { required: true, placeholder: 'United States' })}
            <Field label="Currency" htmlFor="ps-currency" required>
              <select
                id="ps-currency"
                value={settings.currency}
                onChange={(e) => set('currency', e.target.value)}
                className={inputClass}
              >
                <option value="USD">USD – US Dollar</option>
                <option value="EUR">EUR – Euro</option>
                <option value="GBP">GBP – British Pound</option>
                <option value="INR">INR – Indian Rupee</option>
                <option value="AUD">AUD – Australian Dollar</option>
                <option value="CAD">CAD – Canadian Dollar</option>
              </select>
            </Field>
          </div>
        </Panel>

        <Panel title="Other methods">
          <div className="grid sm:grid-cols-2 gap-4">
            {text('paypalEmail', 'PayPal email', { type: 'email', placeholder: 'payments@example.com' })}
            {text('upiId', 'UPI ID', { placeholder: 'name@bank', hint: 'India only' })}
          </div>
        </Panel>

        <Panel title="Instructions">
          <Field label="Payment instructions" htmlFor="ps-additionalInfo" hint="Reference format, processing time, anything customers should know.">
            <textarea
              id="ps-additionalInfo"
              value={settings.additionalInfo}
              onChange={(e) => set('additionalInfo', e.target.value)}
              rows={4}
              className={textareaClass}
            />
          </Field>
          <label htmlFor="ps-isActive" className="mt-4 flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              id="ps-isActive"
              checked={settings.isActive}
              onChange={(e) => set('isActive', e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0a66c2] focus:ring-[#0a66c2]"
            />
            <span className="text-sm">
              <span className="font-medium text-slate-900 dark:text-white">Show payment details to customers</span>
              <span className="block text-slate-500 dark:text-slate-400">Turn off to hide them temporarily.</span>
            </span>
          </label>
        </Panel>
      </div>

      {/* Save bar */}
      <div className="sticky bottom-0 mt-6 -mx-4 sm:mx-0 px-4 sm:px-0 py-4 bg-slate-50/95 dark:bg-[#0b0f17]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 sm:border-0 flex items-center justify-end gap-3">
        {missing ? (
          <span className="text-sm text-slate-500 dark:text-slate-400 mr-auto">Bank name, account holder and country are required.</span>
        ) : dirty ? (
          <span className="text-sm text-amber-700 dark:text-amber-400 mr-auto">Unsaved changes</span>
        ) : null}
        {dirty && (
          <button onClick={() => setSettings(saved)} disabled={saving} className={buttonClass('secondary')}>
            Discard
          </button>
        )}
        <button onClick={save} disabled={saving || missing || !dirty} className={buttonClass('primary')}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
