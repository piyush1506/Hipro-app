import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Globe,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { API_BASE, HIPRO_WEB_API_BASE } from '../../utils/apiConfig.js';

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hipro_auth_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
};

/**
 * Modal for reading live vendor data from Hindustan Projects (Hipro-Web) API,
 * importing by Tracking ID or syncing all, and launching Ask for Quotation.
 */
export function HiproWebSyncModal({
  onClose,
  onSynced,
  onAskQuotationForLiveVendor,
  showToastMsg,
}) {
  const [mode, setMode] = useState('live'); // 'live' | 'tracking'
  const [apiUrl, setApiUrl] = useState(HIPRO_WEB_API_BASE);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminToken, setAdminToken] = useState('');
  const [showCreds, setShowCreds] = useState(false);

  // 2FA state for Hipro-Web Master Admin login
  const [twoFaTempToken, setTwoFaTempToken] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [verifying2FA, setVerifying2FA] = useState(false);
  const [pendingActionAfter2FA, setPendingActionAfter2FA] = useState('live');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingLive, setLoadingLive] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [importingId, setImportingId] = useState(null);
  const [liveApplications, setLiveApplications] = useState([]);
  const [liveError, setLiveError] = useState('');

  // Tracking ID / Phone quick import
  const [trackingQuery, setTrackingQuery] = useState('');
  const [phoneOverride, setPhoneOverride] = useState('');
  const [importingTrack, setImportingTrack] = useState(false);

  // Auto-load verified vendors from /api/external/vendors when opened
  useEffect(() => {
    handleFetchLive();
  }, []);

  const authPayload = () => ({
    apiUrl: apiUrl.trim() || undefined,
    ...(adminToken.trim() ? { adminToken: adminToken.trim() } : {}),
    ...(adminEmail.trim() ? { adminEmail: adminEmail.trim() } : {}),
    ...(adminPassword.trim() ? { adminPassword: adminPassword.trim() } : {}),
  });

  const handleFetchLive = async () => {
    setLoadingLive(true);
    setLiveError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/live-vendors`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ...authPayload(),
          status: statusFilter,
          search: searchTerm.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.requires2FA && data.tempToken) {
        setTwoFaTempToken(data.tempToken);
        setPendingActionAfter2FA('live');
        setShowCreds(true);
        setLiveError(data.error || 'Enter your 6-digit Google Authenticator 2FA code below.');
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not read live vendors from Hipro-Web');
      }
      setTwoFaTempToken('');
      setLiveApplications(data.applications || []);
      showToastMsg?.(`Loaded ${data.applications?.length || 0} live vendor(s) from Hindustan Projects.`, 'success');
    } catch (err) {
      setLiveError(err.message);
      showToastMsg?.(err.message, 'error');
    } finally {
      setLoadingLive(false);
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setLiveError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/sync-from-web`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ...authPayload(),
          status: statusFilter,
          search: searchTerm.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.requires2FA && data.tempToken) {
        setTwoFaTempToken(data.tempToken);
        setPendingActionAfter2FA('sync');
        setShowCreds(true);
        setLiveError(data.error || 'Enter your 6-digit Google Authenticator 2FA code below.');
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to sync vendors from Hipro-Web');
      }
      setTwoFaTempToken('');
      showToastMsg?.(data.message || 'Vendors synced from Hindustan Projects!', 'success');
      await onSynced?.();
      if (liveApplications.length > 0) {
        await handleFetchLive();
      }
    } catch (err) {
      setLiveError(err.message);
      showToastMsg?.(err.message, 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    if (!twoFaTempToken || !twoFaCode.trim()) return;
    setVerifying2FA(true);
    setLiveError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/verify-hipro-2fa`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          apiUrl: apiUrl.trim() || undefined,
          tempToken: twoFaTempToken,
          code: twoFaCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid 2FA code');
      }
      if (data.sessionToken) setAdminToken(data.sessionToken);
      setTwoFaTempToken('');
      setTwoFaCode('');
      showToastMsg?.(data.message || '2FA verified!', 'success');
      if (pendingActionAfter2FA === 'sync') {
        await handleSyncAll();
      } else {
        await handleFetchLive();
      }
    } catch (err) {
      setLiveError(err.message);
      showToastMsg?.(err.message, 'error');
    } finally {
      setVerifying2FA(false);
    }
  };

  const handleSyncSingleApp = async (app) => {
    setImportingId(app.id || app.trackingId);
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/import-tracking`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ application: app, apiUrl: apiUrl.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Sync failed');
      showToastMsg?.(data.message, 'success');
      setLiveApplications((prev) =>
        prev.map((a) =>
          a.id === app.id || a.trackingId === app.trackingId
            ? { ...a, isSyncedToApp: true, appVendorId: data.vendor?.id }
            : a
        )
      );
      await onSynced?.();
    } catch (err) {
      showToastMsg?.(err.message, 'error');
    } finally {
      setImportingId(null);
    }
  };

  const handleImportByTracking = async (e) => {
    e.preventDefault();
    if (!trackingQuery.trim()) return;
    setImportingTrack(true);
    setLiveError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/import-tracking`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          trackingId: trackingQuery.trim(),
          phone: phoneOverride.trim() || undefined,
          apiUrl: apiUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Import failed');
      }
      showToastMsg?.(data.message, 'success');
      await onSynced?.();
      onClose();
    } catch (err) {
      setLiveError(err.message);
      showToastMsg?.(err.message, 'error');
    } finally {
      setImportingTrack(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              <span>Hindustan Projects (Hipro-Web) Live Vendor Sync</span>
            </h3>
            <p className="text-xs text-slate-500">
              Read live registered vendors from Hipro-Web API, sync to App DB, and request quotations.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex items-center gap-2">
            {[
              ['live', 'Live Hipro-Web API Reader'],
              ['tracking', 'Import by Tracking ID / Phone'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`px-3 py-2 text-xs font-semibold border-b-2 ${
                  mode === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowCreds((p) => !p)}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 pb-1"
          >
            {showCreds ? 'Hide API Settings' : 'API Settings'}
          </button>
        </div>

        {showCreds && (
          <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Hipro-Web API URL</span>
                <input
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="https://hindustanprojects.in"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Admin Email (optional if in .env)</span>
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@hindustanprojects.in"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Admin Password</span>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Session Cookie (if 2FA)</span>
                <input
                  type="password"
                  value={adminToken}
                  onChange={(e) => setAdminToken(e.target.value)}
                  placeholder="admin_session token (optional)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
                />
              </label>
            </div>

            {twoFaTempToken && (
              <form onSubmit={handleVerify2FA} className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex-1">
                  <span className="font-bold text-amber-950 block">2FA Required (Google Authenticator)</span>
                  <span className="text-[11px] text-amber-800">Enter your 6-digit TOTP or backup code to verify your session (stays connected for 7 days).</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  placeholder="6-digit OTP code"
                  className="px-3 py-1.5 rounded-lg border border-amber-400 bg-white text-slate-900 font-mono font-bold w-full sm:w-40"
                />
                <button
                  type="submit"
                  disabled={verifying2FA || !twoFaCode.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-white font-bold disabled:opacity-50 shrink-0"
                >
                  {verifying2FA ? 'Verifying...' : 'Verify 2FA & Load'}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {liveError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {liveError}
            </div>
          )}

          {mode === 'live' ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="APPROVED">Approved Only</option>
                  <option value="SUBMITTED">Submitted / New</option>
                  <option value="PENDING">Pending Review</option>
                </select>
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter by company, name, tracking ID, phone..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleFetchLive}
                  disabled={loadingLive}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
                  <span>{loadingLive ? 'Reading...' : 'Read Live Vendors'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={syncingAll}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{syncingAll ? 'Syncing...' : 'Sync All to App'}</span>
                </button>
              </div>

              {liveApplications.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500 space-y-1">
                  <Globe className="w-6 h-6 text-slate-300 mx-auto" />
                  <div className="font-semibold text-slate-700">Click "Read Live Vendors" to fetch from Hindustan Projects</div>
                  <div>Pulls live verified partners from `https://hindustanprojects.in/api/external/vendors`.</div>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Vendor & Firm</th>
                        <th className="py-2.5 px-3">Contact & City</th>
                        <th className="py-2.5 px-3">Trade & Tier</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {liveApplications.map((app) => (
                        <tr key={app.id || app.trackingId} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{app.companyName || app.contactName}</div>
                            <div className="text-slate-500">{app.contactName} • <span className="font-mono">{app.trackingId}</span></div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-mono text-slate-800">{app.phone || '—'}</div>
                            <div className="text-slate-500">{[app.city, app.state].filter(Boolean).join(', ')}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-blue-700">{app.category || 'General'}</div>
                            <div className="text-slate-500">{app.tier || 'PROVISIONAL'} • Score {app.eligibilityScore ?? '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 space-y-1">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${app.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                              {app.status}
                            </span>
                            {app.isSyncedToApp && (
                              <div className="text-[10px] font-semibold text-emerald-700">Synced in App</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={importingId === (app.id || app.trackingId)}
                                onClick={() => handleSyncSingleApp(app)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                              >
                                {importingId === (app.id || app.trackingId) ? '...' : app.isSyncedToApp ? 'Refresh' : 'Sync'}
                              </button>
                              {String(app.status || '').toUpperCase() === 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => onAskQuotationForLiveVendor?.(app)}
                                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>Ask Quote</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleImportByTracking} className="space-y-3 text-xs max-w-lg mx-auto py-3">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800">
                Fetch a registered vendor directly from Hindustan Projects public `/track` API using their <strong>HP-EMP-...</strong> Tracking ID or 10-digit Mobile Number (works even without remote admin credentials).
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Tracking ID or Mobile Number *</span>
                <input
                  value={trackingQuery}
                  onChange={(e) => setTrackingQuery(e.target.value)}
                  placeholder="e.g. HP-EMP-849201 or 9829012345"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Mobile Phone (if importing via HP-EMP ID)</span>
                <input
                  value={phoneOverride}
                  onChange={(e) => setPhoneOverride(e.target.value)}
                  placeholder="10-digit mobile if public track response redacts phone"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importingTrack}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  {importingTrack ? 'Importing...' : 'Import Live Vendor'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Modal for asking a vendor (local or live Hipro-Web vendor) for a quotation
 * or assigning a requirement directly from the App Admin Panel.
 */
export function AskQuotationModal({
  vendor,
  hiproWebApplication,
  requests = [],
  onClose,
  onSuccess,
  showToastMsg,
}) {
  const displayName = vendor?.businessName || vendor?.name || hiproWebApplication?.companyName || hiproWebApplication?.contactName || 'Vendor';
  const trackingBadge = vendor?.empanelmentTrackingId || hiproWebApplication?.trackingId || null;

  const [mode, setMode] = useState('QUOTE_REQUESTED'); // 'QUOTE_REQUESTED' | 'ASSIGNED'
  const [serviceRequestId, setServiceRequestId] = useState('');
  const [title, setTitle] = useState('');
  const [projectName, setProjectName] = useState('');
  const [scopeOfWork, setScopeOfWork] = useState('');
  const [city, setCity] = useState(vendor?.city || hiproWebApplication?.city || '');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [notes, setNotes] = useState('');
  const [syncWorkOrderToHiproWeb, setSyncWorkOrderToHiproWeb] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestSelect = (reqId) => {
    setServiceRequestId(reqId);
    const reqObj = requests.find((r) => r.id === reqId);
    if (reqObj) {
      if (!title) setTitle(`${reqObj.servicecode || 'Service'} — #${reqObj.requestNumber || reqObj.id.slice(0, 6)}`);
      if (!scopeOfWork) setScopeOfWork(reqObj.issueDescription || `${reqObj.propertyType || ''} • ${reqObj.propertySize || ''}`.trim());
      if (!city && reqObj.location) setCity(reqObj.location);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !scopeOfWork.trim()) {
      showToastMsg?.('Title and scope of work are required', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/empanelment/ask-quotation`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          vendorId: vendor?.id || undefined,
          hiproWebApplication: !vendor?.id ? hiproWebApplication : undefined,
          serviceRequestId: serviceRequestId || undefined,
          title: title.trim(),
          projectName: projectName.trim() || undefined,
          scopeOfWork: scopeOfWork.trim(),
          city: city.trim() || undefined,
          budgetAmount: budgetAmount ? parseFloat(budgetAmount) : undefined,
          targetDate: targetDate || undefined,
          priority,
          notes: notes.trim() || undefined,
          mode,
          syncWorkOrderToHiproWeb,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send requirement');
      }
      showToastMsg?.(data.message || 'Quotation request dispatched!', 'success');
      await onSuccess?.(data.dispatch);
      onClose();
    } catch (err) {
      showToastMsg?.(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Ask for Quotation / Give Requirement</h3>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <span>{displayName}</span>
              {trackingBadge && (
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">
                  {trackingBadge}
                </span>
              )}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {[
              ['QUOTE_REQUESTED', 'Ask for Quotation'],
              ['ASSIGNED', 'Assign Work Directly'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMode(val)}
                className={`py-2 px-3 rounded-lg border font-semibold ${
                  mode === val
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {requests.length > 0 && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">Link Customer Request (Optional)</span>
              <select
                value={serviceRequestId}
                onChange={(e) => handleRequestSelect(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Custom / Standalone Requirement --</option>
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.requestNumber || r.id.slice(0, 8)} — {r.servicecode || 'Service'} ({r.location || 'Site'})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">Requirement Title *</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Terrace Waterproofing & Brickbat Coba"
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">Project / Site Name</span>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Udaipur Villa Site"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">City</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Bhilwara"
                className={inputCls}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">Requirement / BOQ Scope *</span>
            <textarea
              required
              rows={3}
              value={scopeOfWork}
              onChange={(e) => setScopeOfWork(e.target.value)}
              placeholder="Specify quantities, technical details, timeline expectation, and quotation terms..."
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">Est. Budget (₹)</span>
              <input
                type="number"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder="50000"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">Target Date</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600">Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls}>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">Admin Remarks / Notes</span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any instruction for quotation submission..."
              className={inputCls}
            />
          </label>

          {(vendor?.hiproWebApplicationId || hiproWebApplication?.id) && (
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={syncWorkOrderToHiproWeb}
                onChange={(e) => setSyncWorkOrderToHiproWeb(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="text-slate-700 font-medium flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                Mirror as Work Order in Hipro-Web Vendor Portal (if configured)
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sending...' : mode === 'ASSIGNED' ? 'Assign Requirement' : 'Ask for Quotation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
