import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { avatarColor, initials } from '../utils';

export function Avatar({ name, id, size = '' }) {
  return (
    <div className={`avatar ${size}`} style={{ background: avatarColor(id || name) }} title={name}>
      {initials(name)}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, width }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={width ? { maxWidth: width } : undefined}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{Icon && <Icon size={28} />}</div>
      <h4>{title}</h4>
      <p style={{ margin: '0 0 18px' }}>{text}</p>
      {action}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, unit, tint = 'var(--accent)', foot }) {
  return (
    <div className="card stat" style={{ '--tint': tint }}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <div className="stat-icon" style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)`, color: tint }}>
          <Icon size={20} />
        </div>
      </div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {foot && <div className="muted small">{foot}</div>}
    </div>
  );
}

/** Two-step delete button - first click arms it, second confirms. */
export function ConfirmButton({ onConfirm, children, label = 'Delete', className = 'btn btn-danger btn-sm' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={className}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) onConfirm();
        else setArmed(true);
      }}
    >
      {children}
      {armed ? 'Confirm?' : label}
    </button>
  );
}

export function Skeleton({ h = 20, w = '100%', style }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

export function Spinner() {
  return <span className="spinner" aria-label="Loading" />;
}
