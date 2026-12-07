import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Smartphone } from 'lucide-react';

export default function MobileQrModal({ open, onClose }) {
  const [customUrl, setCustomUrl] = useState('');

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';

  const trimmedCustom = customUrl.trim();
  const qrValue = trimmedCustom || currentUrl;

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="qr-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="qr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
      >
        <div className="qr-modal-header">
          <div className="qr-modal-title-row">
            <Smartphone size={18} color="#06392C" />
            <h2 id="qr-modal-title" className="qr-modal-title">
              Ver Órbita en móvil
            </h2>
          </div>
          <button
            type="button"
            className="qr-modal-close"
            aria-label="Cerrar diálogo QR"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <p className="qr-modal-desc">
          Escanea este código con la cámara de tu teléfono para abrir la vista móvil.
        </p>

        <div className="qr-code-box">
          <QRCodeSVG
            value={qrValue}
            size={196}
            bgColor="#FFFFFF"
            fgColor="#06392C"
            level="M"
          />
        </div>

        <p className="qr-url-preview" title={qrValue}>
          {qrValue}
        </p>

        {isLocalhost && (
          <div className="qr-local-note">
            <p>
              <strong>Nota:</strong> <code>{hostname}</code> solo es accesible desde este equipo y
              no abrirá en otro dispositivo. Si usas un túnel o URL pública, pégala aquí para
              actualizar el código QR en tiempo real:
            </p>
            <label htmlFor="qr-custom-url" className="qr-input-label">
              URL pública o de túnel (opcional)
            </label>
            <input
              id="qr-custom-url"
              type="url"
              className="qr-input"
              placeholder="https://tu-tunel-publico.example.com"
              value={customUrl}
              onChange={(event) => setCustomUrl(event.target.value)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
