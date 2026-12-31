import React from 'react';
import { LogOut, RefreshCw, Search, X } from 'lucide-react';

export function PanelHeader({ title, subtitle, loading = false, onRefresh, onLogout, rightExtra }) {
  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-slate-900 truncate">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {rightExtra}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomTabBar({ items = [], activeTab, onChange }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200">
      <div
        className="max-w-3xl mx-auto grid"
        style={{ gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-col items-center justify-center py-2.5 gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#007AFF]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function FilterPillGroup({ options = [], value, onChange }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {options.map((pill) => {
        const active = value === pill.id;
        return (
          <button
            key={pill.id}
            type="button"
            onClick={() => onChange(pill.id)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
              active
                ? 'bg-[#007AFF] text-white border-[#007AFF]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {pill.label}
          </button>
        );
      })}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
      />
    </div>
  );
}

export function LoadingCard({ message = 'Loading...' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
      <div className="w-5 h-5 border-2 border-slate-200 border-t-[#007AFF] rounded-full animate-spin" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyStateCard({ icon: Icon, title, subtitle }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-1">
      {Icon && <Icon className="w-8 h-8 text-slate-300 mx-auto" />}
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function ModalSheet({ open, onClose, title, children, footer, maxWidth = 'max-w-md' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className={`bg-white w-full ${maxWidth} rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[85vh] flex flex-col`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50">{footer}</div>
        )}
      </div>
    </div>
  );
}
