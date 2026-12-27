import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard, Wallet, ArrowDownToLine, CheckCircle2, Clock,
  AlertCircle, RefreshCw, Edit3, Save, Building2, IndianRupee
} from 'lucide-react';

const STATUS_BADGE = {
  PAID: 'bg-blue-50 text-[#007AFF] border-blue-200',
  APPROVED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  COMPLETED: 'bg-slate-900 text-white border-slate-900',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  ASSIGNED: 'bg-blue-50 text-[#007AFF] border-blue-200',
};

const fmtINR = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const fmtDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? '—'
    : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function VendorPaymentsSection({ API_BASE, showToastMsg, t = (en) => en }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({
    totalEarnings: 0,
    pendingJobsAmount: 0,
    totalPaidOut: 0,
    pendingPayoutAmount: 0,
    settledBalance: 0,
    onHoldUntilWeekend: 0,
    availableBalance: 0,
    completedJobsCount: 0,
    totalJobsCount: 0,
  });
  const [bankAccount, setBankAccount] = useState({
    bankName: '',
    accountNumber: '',
    maskedAccount: '',
    ifscCode: '',
    isComplete: false,
  });
  const [payoutPolicy, setPayoutPolicy] = useState({ isPayoutWindowOpen: false, nextPayoutDate: "" });
  const [payouts, setPayouts] = useState([]);
  const [earningsHistory, setEarningsHistory] = useState([]);

  const [editingBank, setEditingBank] = useState(false);
  const [bankForm, setBankForm] = useState({ bankName: '', accountNumber: '', ifscCode: '' });
  const [savingBank, setSavingBank] = useState(false);

  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [requesting, setRequesting] = useState(false);

  const getToken = () =>
    localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token') || '';

  const fetchPayments = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      setError('Session expired. Please login again.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/vendor-payments/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.message || 'Could not load payment details');
        return;
      }
      setSummary(data.summary || {});
      setPayoutPolicy(data.payoutPolicy || { isPayoutWindowOpen: false, nextPayoutDate: "" });
      const ba = data.bankAccount || {};
      setBankAccount(ba);
      setBankForm({
        bankName: ba.bankName || '',
        accountNumber: ba.accountNumber || '',
        ifscCode: ba.ifscCode || '',
      });
      setPayouts(Array.isArray(data.payouts) ? data.payouts : []);
      setEarningsHistory(Array.isArray(data.earningsHistory) ? data.earningsHistory : []);
    } catch {
      setError('Network error while loading payments.');
    } finally {
      setLoading(false);
    }
  }, [API_BASE]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleSaveBank = async (e) => {
    e.preventDefault();
    const token = getToken();
    setSavingBank(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/vendor-payments/bank`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bankForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToastMsg?.(data?.message || t('Failed to save bank details', 'बैंक विवरण सेव नहीं हो सका'), 'error');
        return;
      }
      setBankAccount(data.bankAccount);
      setEditingBank(false);
      showToastMsg?.(t('Bank details saved!', 'बैंक विवरण सेव हो गया!'));
    } catch {
      showToastMsg?.(t('Network error', 'नेटवर्क समस्या'), 'error');
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    const token = getToken();
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToastMsg?.(t('Enter a valid amount', 'सही राशि दर्ज करें'), 'error');
      return;
    }
    setRequesting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/vendor-payments/payout-request`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount, note: payoutNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToastMsg?.(data?.message || t('Could not submit payout request', 'पेआउट अनुरोध नहीं हो सका'), 'error');
        return;
      }
      setPayoutAmount('');
      setPayoutNote('');
      showToastMsg?.(t('Payout request submitted!', 'पेआउट अनुरोध भेज दिया गया!'));
      fetchPayments();
    } catch {
      showToastMsg?.(t('Network error', 'नेटवर्क समस्या'), 'error');
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EBF4FF] flex items-center justify-center">
            <Wallet className="w-5 h-5 text-[#007AFF]" />
          </div>
          <div>
            <h2 className="font-heading font-bold text-base text-[#1C1C1E]">
              {t('Payments & Payouts', 'भुगतान और पेआउट')}
            </h2>
            <p className="text-xs text-[#6E6E73]">
              {t('Track job earnings, manage bank details & request payouts.', 'कमाई ट्रैक करें, बैंक खाता जोड़ें और पेआउट मांगें।')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchPayments}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#1C1C1E]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('Refresh', 'रिफ्रेश')}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Weekend Settlement Policy Banner */}
      <div className={`p-3.5 sm:p-4 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
        payoutPolicy.isPayoutWindowOpen
          ? "bg-[#EBF4FF] border-[#CBE2FF] text-[#0F294A]"
          : "bg-amber-50 border-amber-200 text-amber-900"
      }`}>
        <div className="flex items-center gap-2 font-semibold">
          <Clock className="w-4 h-4 shrink-0" />
          <span>
            {payoutPolicy.isPayoutWindowOpen
              ? t("Weekend payout window is OPEN (Sat–Sun). You can request withdrawal now.", "वीकेंड पेआउट विंडो खुली है (शनि–रवि)। आप अभी पेआउट अनुरोध भेज सकते हैं।")
              : t(`Earnings after OTP completion are held and payable on weekends (Sat–Sun). Next payout: ${payoutPolicy.nextPayoutDate || "Saturday"}`, `OTP पूरा होने के बाद राशि तुरंत नहीं निकलती — भुगतान वीकेंड (शनि–रवि) को होता है। अगला पेआउट: ${payoutPolicy.nextPayoutDate || "शनिवार"}`)}
          </span>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
          payoutPolicy.isPayoutWindowOpen
            ? "bg-white text-[#007AFF] border-[#CBE2FF]"
            : "bg-white text-amber-800 border-amber-200"
        }`}>
          {payoutPolicy.isPayoutWindowOpen ? t("OPEN", "खुला है") : t("WEEKEND ONLY", "सिर्फ वीकेंड")}
        </span>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: t('Available Balance', 'उपलब्ध बैलेंस'),
            value: fmtINR(summary.availableBalance),
            sub: payoutPolicy.isPayoutWindowOpen ? t('Ready to withdraw', 'निकासी के लिए तैयार') : `${fmtINR(summary.onHoldUntilWeekend)} ${t('on hold till weekend', 'वीकेंड तक होल्ड')}`,
            accent: 'text-[#007AFF]',
            icon: Wallet,
          },
          {
            label: t('Total Earned', 'कुल कमाई'),
            value: fmtINR(summary.totalEarnings),
            sub: `${summary.completedJobsCount || 0} ${t('completed jobs', 'पूरे कार्य')}`,
            accent: 'text-[#1C1C1E]',
            icon: IndianRupee,
          },
          {
            label: t('Total Paid Out', 'कुल भुगतान मिला'),
            value: fmtINR(summary.totalPaidOut),
            sub: t('Settled to bank', 'बैंक में जमा'),
            accent: 'text-[#1C1C1E]',
            icon: CheckCircle2,
          },
          {
            label: t('Pending Payouts', 'लंबित पेआउट'),
            value: fmtINR(summary.pendingPayoutAmount),
            sub: `${fmtINR(summary.pendingJobsAmount)} ${t('in active jobs', 'चालू कार्यों में')}`,
            accent: 'text-amber-700',
            icon: Clock,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold text-[#6E6E73]">{card.label}</span>
              <card.icon className="w-4 h-4 text-[#007AFF] shrink-0" />
            </div>
            <div className={`tabular-nums font-bold text-xl sm:text-2xl ${card.accent}`}>
              {card.value}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Bank Account + Request Payout Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bank Account Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4.5 h-4.5 text-[#007AFF]" />
              <h3 className="font-heading font-bold text-sm text-[#1C1C1E]">
                {t('Bank Account Details', 'बैंक खाते का विवरण')}
              </h3>
            </div>
            {!editingBank && (
              <button
                type="button"
                onClick={() => setEditingBank(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F2F2F7] hover:bg-[#E5E5EA] text-xs font-bold text-[#1C1C1E]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {bankAccount.isComplete ? t('Edit', 'बदलें') : t('Add Bank', 'जोड़ें')}
              </button>
            )}
          </div>

          {editingBank ? (
            <form onSubmit={handleSaveBank} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
                  {t('Bank Name', 'बैंक का नाम')}
                </label>
                <input
                  required
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))}
                  placeholder="e.g. State Bank of India"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
                  {t('Account Number', 'खाता संख्या')}
                </label>
                <input
                  required
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm((p) => ({ ...p, accountNumber: e.target.value }))}
                  placeholder="e.g. 123456789012"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-sm text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
                  {t('IFSC Code', 'IFSC कोड')}
                </label>
                <input
                  required
                  value={bankForm.ifscCode}
                  onChange={(e) => setBankForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))}
                  placeholder="e.g. SBIN0001234"
                  maxLength={11}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono uppercase text-sm text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingBank}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-60 text-white text-xs font-bold"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingBank ? t('Saving...', 'सेव हो रहा है...') : t('Save Bank Details', 'सेव करें')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBank(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#F2F2F7] text-[#1C1C1E] text-xs font-bold"
                >
                  {t('Cancel', 'रद्द करें')}
                </button>
              </div>
            </form>
          ) : bankAccount.isComplete ? (
            <div className="p-4 rounded-xl bg-[#F2F2F7] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">{t('Bank', 'बैंक')}</span>
                <span className="font-bold text-[#1C1C1E]">{bankAccount.bankName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">{t('Account No.', 'खाता संख्या')}</span>
                <span className="font-mono font-bold text-[#1C1C1E]">{bankAccount.maskedAccount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">{t('IFSC', 'IFSC')}</span>
                <span className="font-mono font-bold text-[#1C1C1E]">{bankAccount.ifscCode}</span>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              {t(
                'Add your Bank Name, Account Number & IFSC code to receive payouts.',
                'पेआउट प्राप्त करने के लिए अपना बैंक नाम, खाता संख्या और IFSC कोड जोड़ें।'
              )}
            </div>
          )}
        </div>

        {/* Request Payout Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <ArrowDownToLine className="w-4.5 h-4.5 text-[#007AFF]" />
            <h3 className="font-heading font-bold text-sm text-[#1C1C1E]">
              {t('Request Payout', 'पेआउट अनुरोध भेजें')}
            </h3>
          </div>
          <form onSubmit={handleRequestPayout} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
                {t('Amount (₹)', 'राशि (₹)')}
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                max={summary.availableBalance || undefined}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder={`Max ${fmtINR(summary.availableBalance)}`}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-bold text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
                {t('Note (optional)', 'नोट (वैकल्पिक)')}
              </label>
              <input
                value={payoutNote}
                onChange={(e) => setPayoutNote(e.target.value)}
                placeholder={t('e.g. Settlement for completed jobs', 'जैसे: पूरे किए गए कामों का भुगतान')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>
            <button
              type="submit"
              disabled={requesting || !payoutPolicy.isPayoutWindowOpen || !bankAccount.isComplete || summary.availableBalance <= 0}
              className="w-full py-2.5 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all"
            >
              {requesting
                ? t('Submitting...', 'भेजा जा रहा है...')
                : !payoutPolicy.isPayoutWindowOpen ? t('Payable on Weekend (Sat–Sun)', 'वीकेंड (शनि–रवि) को देय') : t('Request Payout', 'पेआउट अनुरोध भेजें')}
            </button>
          </form>
        </div>
      </div>

      {/* Payout History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[#007AFF]" />
          <h3 className="font-heading font-bold text-sm text-[#1C1C1E]">
            {t('Payout History', 'पेआउट इतिहास')}
          </h3>
        </div>
        {payouts.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            {t('No payout requests yet.', 'अभी तक कोई पेआउट अनुरोध नहीं है।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {payouts.map((p) => (
              <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-[#1C1C1E] tabular-nums text-sm">{fmtINR(p.amount)}</div>
                  <div className="text-[#6E6E73]">
                    {p.bankName || 'Bank'} • {p.maskedAccount} • {fmtDate(p.requestedAt)}
                  </div>
                  {p.referenceNo && (
                    <div className="text-[11px] font-mono text-slate-500">Ref: {p.referenceNo}</div>
                  )}
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${STATUS_BADGE[String(p.status).toUpperCase()] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Job Earnings Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <h3 className="font-heading font-bold text-sm text-[#1C1C1E]">
          {t('Job Earnings Breakdown', 'कार्य से कमाई का विवरण')}
        </h3>
        {earningsHistory.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            {t('No assigned jobs yet.', 'अभी तक कोई कार्य असाइन नहीं हुआ है।')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {earningsHistory.map((item) => (
              <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#1C1C1E] truncate">{item.serviceName}</div>
                  <div className="text-[#6E6E73] font-mono">
                    #{item.requestNumber} • {fmtDate(item.date)}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE[item.status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                    {item.status.replace(/_/g, ' ')}
                  </span>
                  <span className="font-bold text-sm tabular-nums text-[#1C1C1E]">{fmtINR(item.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
