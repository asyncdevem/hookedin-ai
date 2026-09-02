'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Check, Plus, Trash2, RefreshCw } from 'lucide-react';

interface LinkedInAccount {
  id: string;
  linkedinId: string;
  name: string;
  email: string | null;
  avatar: string | null;
  isPrimary: boolean;
  isActive: boolean;
  accountType: string;
}

interface LinkedInProfileSwitcherProps {
  onAccountChange?: (accountId: string | null) => void;
  currentAccountId?: string | null;
}

export default function LinkedInProfileSwitcher({ 
  onAccountChange, 
  currentAccountId 
}: LinkedInProfileSwitcherProps) {
  const [accounts, setAccounts] = useState<LinkedInAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(currentAccountId || null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState({ current: 0, max: 1, tier: 'free', canAddMore: false });

  useEffect(() => {
    fetchAccounts();
  }, []);

  // Removed auto-selection of primary account
  // Default to "All Profiles" (null) to show posts without linkedin_account_id filter
  // User can manually select specific account if needed

  const fetchAccounts = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/user/linkedin-accounts', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setAccounts(data.accounts || []);
        setLimit(data.limit);
      }
    } catch (error) {
      console.error('Error fetching LinkedIn accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAccount = (accountId: string | null) => {
    setSelectedAccount(accountId);
    setIsOpen(false);
    onAccountChange?.(accountId);
  };

  const handleReconnect = async (accountId: string) => {
    // Redirect to LinkedIn OAuth
    window.location.href = '/api/auth/linkedin';
  };

  const handleRemove = async (accountId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!confirm('Are you sure you want to disconnect this LinkedIn account?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/user/linkedin-accounts/${accountId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        // Refresh accounts list
        await fetchAccounts();
        
        // If the deleted account was selected, clear selection
        if (selectedAccount === accountId) {
          setSelectedAccount(null);
          onAccountChange?.(null);
        }
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to remove account');
      }
    } catch (error) {
      console.error('Error removing account:', error);
      alert('Failed to remove account');
    }
  };

  const handleAddAccount = () => {
    if (!limit.canAddMore) {
      alert(`You've reached the maximum number of LinkedIn accounts (${limit.max}) for your ${limit.tier} plan. Please upgrade to add more accounts.`);
      return;
    }
    // Redirect to LinkedIn OAuth
    window.location.href = '/api/auth/linkedin';
  };

  const currentAccount = accounts.find(acc => acc.id === selectedAccount);

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#161f30] p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="animate-pulse flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-full" />
          <div className="flex-1">
            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-24 mb-2" />
            <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-32" />
          </div>
        </div>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="bg-white dark:bg-[#161f30] p-4 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-700 shadow-sm hover:border-blue-400 dark:hover:border-blue-600 transition-colors">
        <div className="text-center py-3">
          <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
            </svg>
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-white mb-1">No LinkedIn Account Connected</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">Connect your LinkedIn to start posting</p>
          <button
            onClick={handleAddAccount}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0a66c2] text-white text-sm font-medium rounded-lg hover:bg-[#004182] transition-all shadow-sm hover:shadow-md"
          >
            <Plus size={16} />
            Connect LinkedIn
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#161f30] p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="relative">
        {/* Selected Account Display */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex-1 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded-lg transition-colors"
          >
            <div className="w-10 h-10 bg-gradient-to-br from-[#0a66c2] to-[#004182] rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {currentAccount?.avatar ? (
                <img src={currentAccount.avatar} alt={currentAccount.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                currentAccount?.name?.charAt(0).toUpperCase() || 'L'
              )}
            </div>
            <div className="flex-1 text-left">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                LinkedIn Profile
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {currentAccount?.name || 'Select Account'}
              </p>
              {currentAccount?.email && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {currentAccount.email}
                </p>
              )}
            </div>
            <ChevronDown 
              size={20} 
              className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
            />
          </button>
        </div>
        
        {/* Quick Action Buttons - Below Profile */}
        {currentAccount && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-center gap-3">
            <button
              onClick={() => handleReconnect(currentAccount.id)}
              className="flex items-center gap-2 px-4 py-2 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors text-blue-600 dark:text-blue-400 text-sm font-medium"
              title="Reconnect LinkedIn"
            >
              <RefreshCw size={16} />
              <span>Reconnect</span>
            </button>
            <button
              onClick={(e) => handleRemove(currentAccount.id, e)}
              className="flex items-center gap-2 px-4 py-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors text-red-600 dark:text-red-400 text-sm font-medium"
              title="Disconnect LinkedIn"
            >
              <Trash2 size={16} />
              <span>Disconnect</span>
            </button>
          </div>
        )}

        {/* Dropdown Menu */}
        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            
            {/* Menu */}
            <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1a2332] border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
              {/* All Profiles Option */}
              <div className="p-2 border-b border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => handleSelectAccount(null)}
                  className="w-full flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors"
                >
                  <div className="w-10 h-10 bg-gradient-to-br from-slate-400 to-slate-600 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    ALL
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      All Profiles
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Show posts from all connected accounts
                    </p>
                  </div>
                  {!selectedAccount && (
                    <Check size={18} className="text-[#0a66c2]" />
                  )}
                </button>
              </div>

              {/* Account List */}
              <div className="p-2">
                {accounts.map((account) => (
                  <div
                    key={account.id}
                    className="w-full flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors group cursor-pointer"
                    onClick={() => handleSelectAccount(account.id)}
                  >
                    <div className="w-10 h-10 bg-gradient-to-br from-[#0a66c2] to-[#004182] rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {account.avatar ? (
                        <img src={account.avatar} alt={account.name} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        account.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {account.name}
                        </p>
                        {account.isPrimary && (
                          <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium rounded">
                            Primary
                          </span>
                        )}
                      </div>
                      {account.email && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {account.email}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedAccount === account.id && (
                        <Check size={18} className="text-[#0a66c2]" />
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReconnect(account.id);
                        }}
                        className="p-2 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors opacity-60 hover:opacity-100"
                        title="Reconnect"
                      >
                        <RefreshCw size={16} className="text-blue-600 dark:text-blue-400" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(account.id, e);
                        }}
                        className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-60 hover:opacity-100"
                        title="Remove"
                      >
                        <Trash2 size={16} className="text-red-600 dark:text-red-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Account Button */}
              {limit.canAddMore && (
                <>
                  <div className="border-t border-slate-200 dark:border-slate-700" />
                  <div className="p-2">
                    <button
                      onClick={handleAddAccount}
                      className="w-full flex items-center justify-center gap-2 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors text-[#0a66c2] font-medium text-sm"
                    >
                      <Plus size={18} />
                      Add Another Account
                    </button>
                  </div>
                </>
              )}

              {/* Account Limit Info */}
              <div className="border-t border-slate-200 dark:border-slate-700 p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  {limit.current} of {limit.max} accounts used ({limit.tier} plan)
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
