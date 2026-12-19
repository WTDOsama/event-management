import { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export default function Modal({ open, onClose, title, subtitle, children, size = 'medium', className = '', hideHeader = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section className={`modal modal-${size} ${className}`} role="dialog" aria-modal="true" aria-label={title || 'Dialog'}>
        {!hideHeader && (
          <header className="modal-header">
            <div>
              {title && <h2>{title}</h2>}
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={20} /></button>
          </header>
        )}
        {children}
      </section>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = false, busy = false }) {
  return (
    <Modal open={open} onClose={onClose} size="small" hideHeader>
      <div className="confirm-dialog">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <div className={`confirm-icon ${danger ? 'danger' : ''}`}><AlertTriangle size={25} /></div>
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="confirm-actions">
          <button className="button button-secondary" onClick={onClose}>Keep it</button>
          <button className={`button ${danger ? 'button-danger' : 'button-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
