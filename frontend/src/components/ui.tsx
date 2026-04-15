import { type ButtonHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';
import type { TaskPriority, TaskStatus } from '@/types';

// ── Button ────────────────────────────────────────────────────────────────────

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={clsx('btn', `btn-${variant}`, `btn-${size}`, className)}
        style={btnStyle(variant, size)}
        {...props}
      >
        {loading && <Spinner size={14} />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

function btnStyle(variant: string, size: string): React.CSSProperties {
  const base: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontFamily: 'var(--font-sans)',
    fontWeight: 500,
    borderRadius: 'var(--radius-sm)',
    transition: 'all 0.15s ease',
    cursor: 'pointer',
    border: '1px solid transparent',
    whiteSpace: 'nowrap',
  };
  const sizes: Record<string, React.CSSProperties> = {
    sm:  { padding: '5px 10px', fontSize: '13px' },
    md:  { padding: '8px 16px', fontSize: '14px' },
    lg:  { padding: '11px 22px', fontSize: '15px' },
  };
  const variants: Record<string, React.CSSProperties> = {
    primary:   { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' },
    secondary: { background: 'var(--bg-hover)', color: 'var(--text-primary)', borderColor: 'var(--border-2)' },
    ghost:     { background: 'transparent', color: 'var(--text-secondary)', borderColor: 'transparent' },
    danger:    { background: 'var(--danger-dim)', color: 'var(--danger)', borderColor: 'var(--danger)' },
  };
  return { ...base, ...sizes[size], ...variants[variant] };
}

// ── Input ─────────────────────────────────────────────────────────────────────

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, ...props }, ref) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {label && (
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {label}
          </label>
        )}
        <input
          ref={ref}
          style={{
            width: '100%',
            padding: '9px 12px',
            background: 'var(--bg)',
            border: `1px solid ${error ? 'var(--danger)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
            fontSize: '14px',
            outline: 'none',
            transition: 'border-color 0.15s',
          }}
          {...props}
        />
        {error && (
          <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

// ── Textarea ──────────────────────────────────────────────────────────────────

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, ...props }, ref) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {label && (
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          style={{
            width: '100%',
            padding: '9px 12px',
            background: 'var(--bg)',
            border: `1px solid ${error ? 'var(--danger)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
            fontSize: '14px',
            outline: 'none',
            resize: 'vertical',
            minHeight: '80px',
            fontFamily: 'var(--font-sans)',
          }}
          {...props}
        />
        {error && (
          <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>
        )}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

// ── Select ────────────────────────────────────────────────────────────────────

interface SelectProps {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  error?: string;
}

export function Select({ label, value, onChange, options, error }: SelectProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {label && (
        <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width: '100%',
          padding: '9px 12px',
          background: 'var(--bg)',
          border: `1px solid ${error ? 'var(--danger)' : 'var(--border-2)'}`,
          borderRadius: 'var(--radius-sm)',
          color: 'var(--text-primary)',
          fontSize: '14px',
          outline: 'none',
          cursor: 'pointer',
        }}
      >
        {options.map(o => (
          <option key={o.value} value={o.value} style={{ background: 'var(--bg-card)' }}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>}
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      style={{ animation: 'spin 0.7s linear infinite', flexShrink: 0 }}
    >
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" strokeDasharray="40" strokeDashoffset="15" strokeLinecap="round" />
    </svg>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────

export function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      ...style,
    }}>
      {children}
    </div>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────────

export function StatusBadge({ status }: { status: TaskStatus }) {
  const config: Record<TaskStatus, { label: string; color: string; bg: string }> = {
    todo:        { label: 'To Do',       color: 'var(--status-todo)',        bg: 'rgba(125,143,179,0.1)' },
    in_progress: { label: 'In Progress', color: 'var(--status-in-progress)', bg: 'var(--accent-dim)' },
    done:        { label: 'Done',        color: 'var(--status-done)',        bg: 'var(--success-dim)' },
  };
  const c = config[status];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      padding: '3px 8px', borderRadius: '99px',
      fontSize: '12px', fontWeight: 500,
      color: c.color, background: c.bg,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: c.color, flexShrink: 0 }} />
      {c.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const config: Record<TaskPriority, { label: string; color: string }> = {
    low:    { label: 'Low',    color: 'var(--priority-low)' },
    medium: { label: 'Medium', color: 'var(--priority-medium)' },
    high:   { label: 'High',   color: 'var(--priority-high)' },
  };
  const c = config[priority];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px',
      fontSize: '12px', fontWeight: 500, color: c.color,
    }}>
      <span style={{ fontSize: '10px' }}>▲</span>
      {c.label}
    </span>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────

export function EmptyState({ icon, title, description, action }: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '60px 20px', gap: '12px', textAlign: 'center',
    }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: '4px' }}>{icon}</div>
      <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</h3>
      {description && <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: 320 }}>{description}</p>}
      {action && <div style={{ marginTop: '8px' }}>{action}</div>}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────

export function Modal({ isOpen, onClose, title, children }: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!isOpen) return null;
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="animate-fadeIn"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-2)',
          borderRadius: 'var(--radius-lg)',
          width: '100%',
          maxWidth: '520px',
          maxHeight: '90vh',
          overflow: 'auto',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '20px 24px', borderBottom: '1px solid var(--border)',
        }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600 }}>{title}</h2>
          <button
            onClick={onClose}
            style={{ color: 'var(--text-muted)', padding: '4px', lineHeight: 1, fontSize: '20px', cursor: 'pointer', background: 'none', border: 'none' }}
          >
            ×
          </button>
        </div>
        <div style={{ padding: '24px' }}>{children}</div>
      </div>
    </div>
  );
}

// ── Toast Container ───────────────────────────────────────────────────────────

import { useToast } from '@/context/ToastContext';
import { X } from 'lucide-react';

export function ToastContainer() {
  const { toasts, dismiss } = useToast();
  return (
    <div style={{
      position: 'fixed', bottom: '24px', right: '24px',
      display: 'flex', flexDirection: 'column', gap: '8px',
      zIndex: 9999,
    }}>
      {toasts.map(t => (
        <div
          key={t.id}
          className="animate-slideIn"
          style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '12px 16px',
            background: 'var(--bg-card)',
            border: `1px solid ${t.type === 'error' ? 'var(--danger)' : t.type === 'success' ? 'var(--success)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow-lg)',
            minWidth: '280px', maxWidth: '400px',
            fontSize: '14px',
            color: t.type === 'error' ? 'var(--danger)' : t.type === 'success' ? 'var(--success)' : 'var(--text-primary)',
          }}
        >
          <span style={{ flex: 1 }}>{t.message}</span>
          <button onClick={() => dismiss(t.id)} style={{ color: 'inherit', opacity: 0.6, cursor: 'pointer', background: 'none', border: 'none', padding: 0, lineHeight: 1 }}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
