import React from 'react';

export default function ToggleSwitch({
  checked = false,
  onChange,
  disabled = false,
  label,
  onLabel = 'Active',
  offLabel = 'Inactive',
  showLabel = true,
  size = 'sm',
  title,
  className = '',
}) {
  const isSm = size === 'sm';
  const trackCls = isSm ? 'w-9 h-5' : 'w-11 h-6';
  const thumbCls = isSm ? 'w-4 h-4' : 'w-5 h-5';
  const translateCls = checked ? (isSm ? 'translate-x-4' : 'translate-x-5') : 'translate-x-0';
  const text = label || (checked ? onLabel : offLabel);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={text}
      title={title || text}
      disabled={disabled}
      onClick={(e) => {
        if (disabled) return;
        onChange?.(!checked, e);
      }}
      className={`inline-flex items-center gap-2 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/40 rounded-full disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${className}`}
    >
      <span
        className={`relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out ${trackCls} ${
          checked ? 'bg-[#007AFF]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-transform duration-200 ease-out ${thumbCls} ${translateCls}`}
        />
      </span>
      {showLabel && (
        <span
          className={`text-[11px] font-semibold whitespace-nowrap ${
            checked ? 'text-[#007AFF]' : 'text-slate-500'
          }`}
        >
          {text}
        </span>
      )}
    </button>
  );
}
