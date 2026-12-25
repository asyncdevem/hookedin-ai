'use client';

import { useCallback, useEffect, useState } from 'react';
import { Smartphone, Trash2 } from 'lucide-react';
import { Notice, buttonClass } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface DeviceSession {
  id: string;
  deviceName: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent?: boolean;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function DevicesTab() {
  const { toast, confirm } = useFeedback();
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/devices', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load signed-in devices.');
      setDevices(Array.isArray(data.devices) ? data.devices : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load signed-in devices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevoke = async (device: DeviceSession) => {
    const label = device.deviceName || 'this device';
    const ok = await confirm({
      title: `Revoke ${label}?`,
      description: 'The device will be signed out of the mobile companion app and must verify its email again to sign back in.',
      confirmLabel: 'Revoke access',
    });
    if (!ok) return;

    setRevokingId(device.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/user/devices/${encodeURIComponent(device.id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not revoke device.');
      setDevices((list) => list.filter((d) => d.id !== device.id));
      toast('Device access revoked');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not revoke device.', 'error');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="bg-white dark:bg-[#161f30] rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Smartphone className="text-[#0a66c2] mt-0.5 shrink-0" size={22} aria-hidden />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Mobile companion devices</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Active sessions signed in to the HookedIn Android companion app using email verification.
            </p>
          </div>
        </div>
        <button type="button" onClick={load} disabled={loading} className={buttonClass('secondary', 'sm')}>
          Refresh
        </button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {loading ? (
        <div className="py-10 flex justify-center" role="status" aria-label="Loading devices">
          <span className="w-5 h-5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : devices.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 px-6 text-center">
          <Smartphone className="w-7 h-7 mx-auto text-slate-400" aria-hidden />
          <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">No mobile devices signed in</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in on the HookedIn mobile companion app with your email verification code to manage sessions here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
          {devices.map((device) => (
            <li key={device.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-slate-900 dark:text-white truncate">
                    {device.deviceName || 'Mobile device'}
                  </span>
                  {device.isCurrent && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-[#0a66c2] dark:bg-blue-950/50 dark:text-blue-300">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Last active {formatDateTime(device.lastUsedAt)} · Signed in {formatDateTime(device.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRevoke(device)}
                disabled={revokingId === device.id}
                className={buttonClass('danger', 'sm')}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden />
                {revokingId === device.id ? 'Revoking…' : 'Revoke'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
