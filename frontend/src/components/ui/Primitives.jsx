import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function Card({ children, className = '', padding = 'p-5', interactive = false, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-[#121212] border border-[#262626] shadow-kavi-card',
        interactive &&
          'transition-colors duration-200 hover:border-[#363636] hover:bg-[#141414]',
        padding,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#E8602C] text-[#0A0A0A] font-medium hover:bg-[#FF7A2E] active:scale-[0.99] shadow-[0_0_24px_-8px_rgba(232,96,44,0.65)] border border-[#FF7A2E]/40',
    secondary:
      'bg-[#171717] text-[#F2F2F2] border border-[#262626] hover:bg-[#1E1E1E] hover:border-[#363636]',
    ghost:
      'bg-transparent text-[#9A9A9A] hover:text-[#F2F2F2] hover:bg-[#171717] border border-transparent',
    danger:
      'bg-[#D2543F]/15 text-[#D2543F] border border-[#D2543F]/35 hover:bg-[#D2543F]/25',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-9 px-4 text-sm rounded-xl gap-2',
    lg: 'h-11 px-5 text-sm rounded-xl gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8602C]/60 disabled:opacity-45 disabled:pointer-events-none select-none',
        variants[variant] || variants.secondary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ children, variant = 'neutral', className = '' }) {
  const variants = {
    neutral: 'bg-[#1A1A1A] text-[#9A9A9A] border-[#262626]',
    accent: 'bg-[#E8602C]/12 text-[#FF7A2E] border-[#E8602C]/30',
    success: 'bg-[#8FE3B0]/10 text-[#8FE3B0] border-[#8FE3B0]/25',
    error: 'bg-[#D2543F]/12 text-[#D2543F] border-[#D2543F]/30',
    preview: 'bg-[#1B1613] text-[#FF7A2E] border-[#E8602C]/35',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide',
        variants[variant] || variants.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className = '',
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-[#262626] bg-[#0E0E0E]/70',
        compact ? 'px-4 py-7' : 'px-6 py-12',
        className
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#262626] bg-[#141414] text-[#9A9A9A]">
          <Icon className="h-4 w-4" />
        </div>
      )}
      <p className="text-sm font-medium text-[#F2F2F2]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#9A9A9A]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, id }) {
  const switchId = id || `toggle-${label?.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <label htmlFor={switchId} className="text-sm font-medium text-[#F2F2F2] cursor-pointer">
          {label}
        </label>
        {description && <p className="text-xs text-[#9A9A9A] leading-relaxed">{description}</p>}
      </div>
      <button
        id={switchId}
        role="switch"
        type="button"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8602C]/60',
          checked
            ? 'bg-[#E8602C] border-[#FF7A2E]'
            : 'bg-[#1A1A1A] border-[#262626] hover:border-[#3A3A3A]'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-[#F2F2F2] shadow transition-transform duration-200 mt-[3px]',
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          )}
        />
      </button>
    </div>
  );
}

export function Tooltip({ text, children, side = 'top' }) {
  const [visible, setVisible] = useState(false);
  const posClass =
    side === 'bottom'
      ? 'top-full mt-2 left-1/2 -translate-x-1/2'
      : 'bottom-full mb-2 left-1/2 -translate-x-1/2';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && text && (
        <div
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-[230px] rounded-lg border border-[#262626] bg-[#171717] px-2.5 py-1.5 text-[11px] leading-snug text-[#F2F2F2] shadow-xl',
            posClass
          )}
        >
          {text}
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kavi-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full rounded-2xl border border-[#262626] bg-[#121212] shadow-2xl overflow-hidden animate-kavi-page',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#262626] px-6 py-4">
          <div>
            <h2 id="kavi-modal-title" className="font-display text-lg text-[#F2F2F2]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#9A9A9A]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#9A9A9A] hover:bg-[#1B1B1B] hover:text-[#F2F2F2] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[72vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#262626] bg-[#0F0F0F] px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Dropdown({ trigger, items, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={ref} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          className={cn(
            'absolute z-40 mt-2 min-w-[200px] rounded-xl border border-[#262626] bg-[#141414] p-1.5 shadow-2xl',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {items.map((item) => {
            if (item.divider) {
              return <div key={item.id} className="my-1 border-t border-[#262626]" />;
            }
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onClick?.();
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors',
                  item.active
                    ? 'bg-[#E8602C]/15 text-[#FF7A2E]'
                    : 'text-[#F2F2F2] hover:bg-[#1D1D1D]'
                )}
              >
                {Icon && <Icon className="h-3.5 w-3.5 text-[#9A9A9A]" />}
                <span className="flex-1">{item.label}</span>
                {item.hint && <span className="text-[10px] text-[#9A9A9A]">{item.hint}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  const iconMap = {
    success: <CheckCircle2 className="h-4 w-4 text-[#8FE3B0] shrink-0" />,
    error: <AlertCircle className="h-4 w-4 text-[#D2543F] shrink-0" />,
    info: <Info className="h-4 w-4 text-[#FF7A2E] shrink-0" />,
  };

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#262626] bg-[#141414]/95 px-4 py-3 shadow-2xl backdrop-blur-md animate-kavi-page"
        >
          <div className="mt-0.5">{iconMap[toast.variant] || iconMap.info}</div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[#F2F2F2]">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#9A9A9A]">
                {toast.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-[#9A9A9A] hover:text-[#F2F2F2]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
