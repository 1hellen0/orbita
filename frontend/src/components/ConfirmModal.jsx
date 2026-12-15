import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmModal({
  open,
  title = 'Confirmar acción',
  message,
  confirmLabel = 'Sí, eliminar',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="confirm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onCancel?.();
        }
      }}
    >
      <div className="confirm-modal-card">
        <div className="confirm-modal-head">
          <div className="eyebrow" style={{ marginBottom: 0, color: '#BA1A1A' }}>
            <AlertTriangle size={15} /> Confirmación
          </div>
          <button
            type="button"
            className="qr-modal-close"
            aria-label="Cerrar confirmación"
            disabled={loading}
            onClick={() => onCancel?.()}
          >
            <X size={16} />
          </button>
        </div>

        <h3 id="confirm-modal-title" className="confirm-modal-title">
          {title}
        </h3>
        {message && <p className="card-text confirm-modal-msg">{message}</p>}

        <div className="confirm-modal-actions">
          <button
            type="button"
            className="btn btn-secondary btn-pill"
            disabled={loading}
            onClick={() => onCancel?.()}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-pill"
            disabled={loading}
            onClick={() => onConfirm?.()}
          >
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
