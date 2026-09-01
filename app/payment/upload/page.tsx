'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, CreditCard, Copy, CheckCircle, AlertCircle } from 'lucide-react';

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

export default function PaymentUploadPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>('starter');
  const [billingPeriod, setBillingPeriod] = useState<string>('monthly');
  const [planPrice, setPlanPrice] = useState<number>(9);
  
  const [amount, setAmount] = useState('19');
  const [currency, setCurrency] = useState('USD');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setIsAuthenticated(true);
    
    // Get plan and period from URL
    const params = new URLSearchParams(window.location.search);
    const plan = params.get('plan') || 'starter';
    const period = params.get('period') || 'monthly';
    setSelectedPlan(plan);
    setBillingPeriod(period);
    
    // Set amount based on plan and billing period
    const monthlyPrices: Record<string, number> = {
      byok: 5,
      starter: 9,
      pro: 19,
      business: 39,
    };
    
    const periodMultiplier: Record<string, number> = {
      monthly: 1,
      quarterly: 3,
      biannual: 6,
      annual: 12,
    };
    
    const monthlyPrice = monthlyPrices[plan] || 9;
    const multiplier = periodMultiplier[period] || 1;
    const totalPrice = monthlyPrice * multiplier;
    
    setPlanPrice(totalPrice);
    setAmount(totalPrice.toString());
    
    fetchPaymentDetails();
  }, [router]);

  const fetchPaymentDetails = async () => {
    try {
      const res = await fetch('/api/payment/details');
      const data = await res.json();
      
      if (data.available && data.settings) {
        setPaymentSettings(data.settings);
        setCurrency(data.settings.currency || 'USD');
      }
    } catch (error) {
      console.error('Error fetching payment details:', error);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('File size must be less than 5MB');
        return;
      }
      setProofImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!proofImage) {
      setError('Please upload payment proof image');
      setLoading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('amount', amount);
      formData.append('currency', currency);
      formData.append('paymentMethod', paymentMethod);
      formData.append('transactionId', transactionId);
      formData.append('notes', `Plan: ${selectedPlan}\nBilling Period: ${billingPeriod}\n${notes}`);
      formData.append('proofImage', proofImage);

      const token = localStorage.getItem('token');
      const res = await fetch('/api/payment/upload-proof', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to upload payment proof');
        setLoading(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/dashboard');
      }, 3000);
    } catch {
      setError('Something went wrong');
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg text-center">
          <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-2">
            Payment Proof Submitted!
          </h2>
          <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
            Your payment proof has been submitted successfully. Our admin team will review it shortly and activate your Pro subscription.
          </p>
          <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
            Redirecting to dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 py-16">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Upload Payment Proof
          </h1>
          <p className="text-lg text-[#74739E] dark:text-[#9493b8]">
            Submit your payment proof for manual verification
          </p>
          {selectedPlan && (
            <div className="mt-4 inline-block px-6 py-3 bg-gradient-to-r from-[#2B2B6F] to-[#22AEAF] rounded-full">
              <span className="text-white font-semibold">
                Selected Plan: {selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)} - ${planPrice}/month
              </span>
            </div>
          )}
        </div>

        {/* Payment Instructions */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-300 mb-3">
            Payment Instructions
          </h3>
          <div className="space-y-2 text-sm text-blue-800 dark:text-blue-400">
            <p><strong>Plan:</strong> {selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)}</p>
            <p><strong>Amount:</strong> ${planPrice} USD (or equivalent in your currency)</p>
            <p><strong>Payment Methods:</strong> Bank Transfer, PayPal, Crypto, UPI, etc.</p>
            <p><strong>What to upload:</strong> Screenshot or photo of payment confirmation</p>
            <p><strong>Processing Time:</strong> Usually within 24 hours</p>
          </div>
        </div>

        {/* Payment Details */}
        {paymentSettings && (
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg mb-8">
            <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-6">
              Payment Details
            </h3>

            {/* Bank Transfer */}
            {(paymentSettings.iban || paymentSettings.accountNumber) && (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <Building2 className="text-[#22AEAF]" size={20} />
                  <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                    Bank Transfer
                  </h4>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div>
                      <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Bank Name</div>
                      <div className="font-medium text-[#2B2B6F] dark:text-white">{paymentSettings.bankName}</div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div>
                      <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Account Holder</div>
                      <div className="font-medium text-[#2B2B6F] dark:text-white">{paymentSettings.accountHolderName}</div>
                    </div>
                  </div>

                  {paymentSettings.iban && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">IBAN</div>
                        <div className="font-mono text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.iban}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.iban!, 'iban')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'iban' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}

                  {paymentSettings.swiftBic && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">SWIFT/BIC</div>
                        <div className="font-mono text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.swiftBic}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.swiftBic!, 'swift')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'swift' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}

                  {paymentSettings.accountNumber && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Account Number</div>
                        <div className="font-mono text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.accountNumber}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.accountNumber!, 'account')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'account' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}

                  {paymentSettings.routingNumber && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Routing Number</div>
                        <div className="font-mono text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.routingNumber}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.routingNumber!, 'routing')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'routing' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}

                  <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div>
                      <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Country</div>
                      <div className="font-medium text-[#2B2B6F] dark:text-white">{paymentSettings.country}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Alternative Payment Methods */}
            {(paymentSettings.paypalEmail || paymentSettings.upiId) && (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <CreditCard className="text-[#22AEAF]" size={20} />
                  <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                    Alternative Methods
                  </h4>
                </div>

                <div className="space-y-3">
                  {paymentSettings.paypalEmail && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">PayPal</div>
                        <div className="text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.paypalEmail}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.paypalEmail!, 'paypal')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'paypal' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}

                  {paymentSettings.upiId && (
                    <div className="flex justify-between items-center p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                      <div className="flex-1">
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">UPI (India)</div>
                        <div className="text-sm text-[#2B2B6F] dark:text-white">{paymentSettings.upiId}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(paymentSettings.upiId!, 'upi')}
                        className="ml-2 p-2 hover:bg-[#22AEAF]/10 rounded transition-colors"
                      >
                        {copiedField === 'upi' ? (
                          <CheckCircle size={16} className="text-green-500" />
                        ) : (
                          <Copy size={16} className="text-[#74739E]" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Additional Info */}
            {paymentSettings.additionalInfo && (
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" size={16} />
                  <div className="text-sm text-yellow-800 dark:text-yellow-300 whitespace-pre-wrap">
                    {paymentSettings.additionalInfo}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          {error && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
                Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                min="0"
                step="0.01"
                className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
                Currency <span className="text-red-500">*</span>
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                required
                className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="INR">INR</option>
                <option value="AUD">AUD</option>
                <option value="CAD">CAD</option>
              </select>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
              Payment Method <span className="text-red-500">*</span>
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              required
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            >
              <option value="">Select payment method</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="PayPal">PayPal</option>
              <option value="Crypto">Cryptocurrency</option>
              <option value="UPI">UPI</option>
              <option value="Wise">Wise</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
              Transaction ID (Optional)
            </label>
            <input
              type="text"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              placeholder="e.g., TXN123456789"
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
              Payment Proof Image <span className="text-red-500">*</span>
            </label>
            <div className="border-2 border-dashed border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg p-6 text-center">
              {imagePreview ? (
                <div className="space-y-4">
                  <img
                    src={imagePreview}
                    alt="Payment proof preview"
                    className="max-h-64 mx-auto rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setProofImage(null);
                      setImagePreview(null);
                    }}
                    className="text-sm text-red-500 hover:text-red-600"
                  >
                    Remove image
                  </button>
                </div>
              ) : (
                <div>
                  <svg className="w-12 h-12 mx-auto mb-4 text-[#74739E] dark:text-[#9493b8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-[#74739E] dark:text-[#9493b8] mb-2">
                    Click to upload or drag and drop
                  </p>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                    PNG, JPG, WEBP up to 5MB
                  </p>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={handleImageChange}
                    required
                    className="hidden"
                    id="proof-image"
                  />
                  <label
                    htmlFor="proof-image"
                    className="mt-4 inline-block px-6 py-2 bg-[#22AEAF] text-white rounded-lg cursor-pointer hover:bg-[#1d9899] transition-all"
                  >
                    Choose File
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Any additional information about your payment..."
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-[#2B2B6F] text-white rounded-lg font-bold hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
          >
            {loading ? 'Submitting...' : 'Submit Payment Proof'}
          </button>

          <p className="mt-4 text-center text-sm text-[#74739E] dark:text-[#9493b8]">
            Your payment will be reviewed by our admin team within 24 hours
          </p>
        </form>
      </main>
    </div>
  );
}
