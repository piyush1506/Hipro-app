import React, { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, Edit2, X, RefreshCw } from 'lucide-react';
import ToggleSwitch from '../ui/ToggleSwitch.jsx';

const TYPE_STYLES = {
  INFO: { label: 'Info (Blue)', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  WARNING: { label: 'Warning (Amber)', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  PROMO: { label: 'Promo (Green)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MAINTENANCE: { label: 'Maintenance (Red)', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const EMPTY_FORM = {
  title: '',
  titleHi: '',
  message: '',
  messageHi: '',
  type: 'INFO',
  section: 'all',
  city: '',
  ctaLabel: '',
  ctaRoute: '',
  dismissible: true,
  isActive: true,
  priority: 0,
  startsAt: '',
  endsAt: '',
};

export default function AnnouncementsSection({ API_BASE, showToastMsg }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const authHeaders = () => {
    const token = localStorage.getItem('hipro_admin_token') || localStorage.getItem('token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/announcements`, { headers: authHeaders() });
      const data = await res.json();
      if (data.success) setItems(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      showToastMsg?.('Failed to load notices', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      titleHi: item.titleHi || '',
      message: item.message || '',
      messageHi: item.messageHi || '',
      type: item.type || 'INFO',
      section: item.section || 'all',
      city: item.city || '',
      ctaLabel: item.ctaLabel || '',
      ctaRoute: item.ctaRoute || '',
      dismissible: item.dismissible !== false,
      isActive: item.isActive !== false,
      priority: item.priority || 0,
      startsAt: item.startsAt ? String(item.startsAt).slice(0, 16) : '',
      endsAt: item.endsAt ? String(item.endsAt).slice(0, 16) : '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      showToastMsg?.('Title and message are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const url = editingId
        ? `${API_BASE}/api/v1/announcements/${editingId}`
        : `${API_BASE}/api/v1/announcements`;
      const method = editingId ? 'PATCH' : 'POST';
      const payload = {
        ...form,
        city: form.city.trim() || null,
        titleHi: form.titleHi.trim() || null,
        messageHi: form.messageHi.trim() || null,
        ctaLabel: form.ctaLabel.trim() || null,
        ctaRoute: form.ctaRoute.trim() || null,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        priority: Number(form.priority) || 0,
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Save failed');
      showToastMsg?.(editingId ? 'Notice updated' : 'Notice published', 'success');
      setShowModal(false);
      await fetchItems();
    } catch (err) {
      showToastMsg?.(err.message || 'Failed to save notice', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item, nextActive) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/announcements/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Update failed');
      setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, isActive: nextActive } : r)));
      showToastMsg?.(nextActive ? 'Notice activated' : 'Notice hidden', 'success');
    } catch (err) {
      showToastMsg?.(err.message || 'Failed to toggle notice', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this notice permanently?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/announcements/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Delete failed');
      setItems((prev) => prev.filter((r) => r.id !== id));
      showToastMsg?.('Notice deleted', 'success');
    } catch (err) {
      showToastMsg?.(err.message || 'Failed to delete notice', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Notice Banners</h2>
            <p className="text-xs text-slate-500">Show dismissible announcements in the Hipro mobile app. Once a user closes a notice, it will not show again.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchItems}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-semibold hover:bg-blue-600"
          >
            <Plus className="w-4 h-4" />
            New Notice
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
          Loading notices...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">No notice banners yet</p>
          <p className="text-xs text-slate-500">Create your first notice to inform users directly on the app home screen.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => {
            const st = TYPE_STYLES[item.type] || TYPE_STYLES.INFO;
            return (
              <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${st.cls}`}>
                      {item.type || 'INFO'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                      Section: {item.section || 'all'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                      City: {item.city || 'All Cities'}
                    </span>
                    {item.dismissible === false && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700">
                        Sticky
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 truncate">{item.title}</h3>
                  <p className="text-xs text-slate-600">{item.message}</p>
                  {(item.titleHi || item.messageHi) && (
                    <p className="text-[11px] text-slate-500">HI: {item.titleHi || ''} {item.messageHi ? `— ${item.messageHi}` : ''}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <ToggleSwitch
                    checked={Boolean(item.isActive)}
                    onChange={(next) => handleToggleActive(item, next)}
                    onLabel="Active"
                    offLabel="Hidden"
                  />
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">{editingId ? 'Edit Notice Banner' : 'Create Notice Banner'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Title (English) *</label>
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" placeholder="Service Update" required />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Title (Hindi)</label>
                  <input value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" placeholder="सेवा सूचना" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Message (English) *</label>
                <textarea rows={2} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" placeholder="FreshInBasket deliveries are live only in Bhilwara." required />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Message (Hindi)</label>
                <textarea rows={2} value={form.messageHi} onChange={(e) => setForm({ ...form, messageHi: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" placeholder="FreshInBasket डिलीवरी अभी केवल भीलवाड़ा में उपलब्ध है।" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white">
                    {Object.entries(TYPE_STYLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Section</label>
                  <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white">
                    <option value="all">All Sections</option>
                    <option value="hipro">Hipro Services</option>
                    <option value="freshinbasket">FreshInBasket</option>
                    <option value="adventure">Adventure</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">City (blank = All)</label>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg" placeholder="Bhilwara" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">CTA Button Text (optional)</label>
                  <input value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg" placeholder="Book Now" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">CTA Route (optional)</label>
                  <input value={form.ctaRoute} onChange={(e) => setForm({ ...form, ctaRoute: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg" placeholder="create_inspection" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <ToggleSwitch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} onLabel="Active" offLabel="Hidden" />
                <ToggleSwitch checked={form.dismissible} onChange={(v) => setForm({ ...form, dismissible: v })} onLabel="User Can Dismiss" offLabel="Sticky (No Close)" />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-50">
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Notice'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
