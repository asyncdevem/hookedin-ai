'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  Save, 
  AlertCircle, 
  CheckCircle, 
  CreditCard, 
  Building2,
  Globe,
  User,
  Mail,
  Phone
} from 'lucide-react';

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

export default function AdminSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [settings, setSettings] = useState<PaymentSettings>({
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
  });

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
    } catch (e) {
      router.push('/login');
      return;
    }

    fetchSettings(token);
  }, [router]);

  const fetchSettings = async (token: string) => {
    try {
      const res = await fetch('/api/admin/payment-settings', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSettings(data.settings);
        }
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/admin/payment-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage({ type: 'success', text: 'Payment settings saved successfully!' });
        if (data.settings) {
          setSettings(data.settings);
        }
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to save settings' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      {/* Navigation */}
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
              HookedIn
            </Link>
            <span className="text-[#74739E] dark:text-[#9493b8]">|</span>
            <h2 className="text-lg text-[#74739E] dark:text-[#9493b8]">Payment Settings</h2>
          </div>
          <Link 
            href="/admin" 
            className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
          >
            Back to Admin
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
            Payment Account Settings
          </h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Configure your bank account details for manual payment processing. These details will be shown to users when they upgrade.
          </p>
        </div>

        {/* Message */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
            message.type === 'success' 
              ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' 
              : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="text-green-500 flex-shrink-0 mt-0.5" size={20} />
            ) : (
              <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
            )}
            <span className={message.type === 'success' ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}>
              {message.text}
            </span>
          </div>
        )}

        {/* Bank Account Details */}
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Building2 className="text-[#22AEAF]" size={24} />
            <h2 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
              Bank Account Information
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Bank Name *
              </label>
              <input
                type="text"
                value={settings.bankName}
                onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                placeholder="e.g., Chase Bank"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Account Holder Name *
              </label>
              <input
                type="text"
                value={settings.accountHolderName}
                onChange={(e) => setSettings({ ...settings, accountHolderName: e.target.value })}
                placeholder="Full name as on account"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                IBAN (International)
              </label>
              <input
                type="text"
                value={settings.iban}
                onChange={(e) => setSettings({ ...settings, iban: e.target.value.toUpperCase() })}
                placeholder="GB29 NWBK 6016 1331 9268 19"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] font-mono"
              />
              <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                For international transfers (Europe, Middle East, etc.)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                SWIFT/BIC Code
              </label>
              <input
                type="text"
                value={settings.swiftBic}
                onChange={(e) => setSettings({ ...settings, swiftBic: e.target.value.toUpperCase() })}
                placeholder="CHASUS33"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] font-mono"
              />
              <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                Required for international wire transfers
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Account Number (US/Domestic)
              </label>
              <input
                type="text"
                value={settings.accountNumber}
                onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
                placeholder="1234567890"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] font-mono"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Routing Number (US)
              </label>
              <input
                type="text"
                value={settings.routingNumber}
                onChange={(e) => setSettings({ ...settings, routingNumber: e.target.value })}
                placeholder="021000021"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] font-mono"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Country *
              </label>
              <input
                type="text"
                value={settings.country}
                onChange={(e) => setSettings({ ...settings, country: e.target.value })}
                placeholder="United States"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Currency *
              </label>
              <select
                value={settings.currency}
                onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              >
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option>
                <option value="INR">INR - Indian Rupee</option>
                <option value="AUD">AUD - Australian Dollar</option>
                <option value="CAD">CAD - Canadian Dollar</option>
              </select>
            </div>
          </div>
        </div>

        {/* Alternative Payment Methods */}
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <CreditCard className="text-[#22AEAF]" size={24} />
            <h2 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
              Alternative Payment Methods
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                PayPal Email
              </label>
              <input
                type="email"
                value={settings.paypalEmail}
                onChange={(e) => setSettings({ ...settings, paypalEmail: e.target.value })}
                placeholder="payments@example.com"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                UPI ID (India)
              </label>
              <input
                type="text"
                value={settings.upiId}
                onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                placeholder="username@paytm"
                className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>
          </div>
        </div>

        {/* Additional Information */}
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Globe className="text-[#22AEAF]" size={24} />
            <h2 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
              Additional Information
            </h2>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Payment Instructions
            </label>
            <textarea
              value={settings.additionalInfo}
              onChange={(e) => setSettings({ ...settings, additionalInfo: e.target.value })}
              placeholder="Add any special instructions for users making payments (e.g., reference number format, processing time, etc.)"
              rows={4}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
            />
            <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
              This will be shown to users on the payment upload page
            </p>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <input
              type="checkbox"
              id="isActive"
              checked={settings.isActive}
              onChange={(e) => setSettings({ ...settings, isActive: e.target.checked })}
              className="w-5 h-5 text-[#22AEAF] border-[#74739E]/30 rounded focus:ring-[#22AEAF]"
            />
            <label htmlFor="isActive" className="text-sm text-[#2B2B6F] dark:text-white">
              Show payment details to users (uncheck to temporarily hide)
            </label>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={20} />
            <div className="text-sm text-blue-800 dark:text-blue-300">
              <p className="font-medium mb-1">Important Notes:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>These details will be displayed to users when they choose to upgrade</li>
                <li>Ensure all information is accurate to avoid payment issues</li>
                <li>You can update these details anytime</li>
                <li>This is a temporary solution until Stripe integration is complete</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4">
          <button
            onClick={handleSave}
            disabled={saving || !settings.bankName || !settings.accountHolderName || !settings.country}
            className="flex-1 px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={20} />
                <span>Save Payment Settings</span>
              </>
            )}
          </button>

          <Link
            href="/admin"
            className="px-6 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium"
          >
            Cancel
          </Link>
        </div>
      </main>
    </div>
  );
}
