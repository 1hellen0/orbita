import { useEffect, useState } from 'react';
import { Shield, Bot, Lock } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { governanceApi, agentsApi } from '../services/api';

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString('es-CR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (_e) {
    return dateStr;
  }
}

export default function AuditGovernancePage() {
  const { user } = useAuth();
  const orgName = user?.organizacion_nombre || 'Mi organización';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [agentExecutions, setAgentExecutions] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadAudit() {
      setLoading(true);
      setError('');
      try {
        const [logsRes, execRes] = await Promise.allSettled([
          governanceApi.getAuditLogs({ limit: 50 }),
          agentsApi.listExecutions(),
        ]);

        if (!active) return;

        if (logsRes.status === 'fulfilled') {
          const items = Array.isArray(logsRes.value)
            ? logsRes.value
            : logsRes.value?.items || logsRes.value?.eventos || [];
          setAuditLogs(items);
        }

        if (execRes.status === 'fulfilled') {
          const items = Array.isArray(execRes.value)
            ? execRes.value
            : execRes.value?.ejecuciones || execRes.value?.items || [];
          setAgentExecutions(items);
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudo cargar la bitácora de auditoría.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAudit();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppLayout>
      <div className="container dash-container">
        <section className="dash-header">
          <div>
            <div className="eyebrow">{orgName} · GOBERNANZA Y TRAZABILIDAD</div>
            <h1 className="dash-title">Auditoría y Gobernanza</h1>
            <p className="dash-subtitle">
              Registro saneado de eventos de seguridad y ejecuciones de agentes de IA (sin
              contraseñas, tokens ni secretos).
            </p>
          </div>
          <span className="readonly-badge">
            <Lock size={14} /> Vista de solo lectura ({user?.rol})
          </span>
        </section>

        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="hero-note">Cargando bitácoras de auditoría...</p>
        ) : (
          <div className="chat-sidebar" style={{ gap: 28 }}>
            {/* Panel 1: Eventos de seguridad y gobernanza */}
            <section className="card">
              <div className="eyebrow">
                <Shield size={15} /> Bitácora de seguridad y gobernanza ({auditLogs.length})
              </div>
              {auditLogs.length === 0 ? (
                <p className="card-text">No hay eventos de auditoría registrados todavía.</p>
              ) : (
                <div className="audit-table-wrap">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Acción</th>
                        <th>Entidad</th>
                        <th>Resultado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((ev) => (
                        <tr key={ev.id}>
                          <td className="mono-cell">{formatDateTime(ev.creado_en)}</td>
                          <td>
                            <strong>{ev.accion}</strong>
                          </td>
                          <td>{ev.entidad || '—'}</td>
                          <td>
                            <span className="status-pill status-pill-volt">
                              {ev.resultado || 'ok'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Panel 2: Ejecuciones de Agentes de IA */}
            <section className="card">
              <div className="eyebrow">
                <Bot size={15} /> Bitácora de ejecuciones de Agentes de IA ({agentExecutions.length})
              </div>
              {agentExecutions.length === 0 ? (
                <p className="card-text">No hay ejecuciones de agentes registradas todavía.</p>
              ) : (
                <div className="audit-table-wrap">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Agente</th>
                        <th>Proveedor / Modelo</th>
                        <th>Estado</th>
                        <th>Latencia</th>
                        <th>Tokens</th>
                      </tr>
                    </thead>
                    <tbody>
                      {agentExecutions.map((ex) => (
                        <tr key={ex.id}>
                          <td className="mono-cell">{formatDateTime(ex.creado_en)}</td>
                          <td>
                            <strong>{ex.agente || ex.tipo_agente || '—'}</strong>
                          </td>
                          <td className="mono-cell">
                            {ex.proveedor || '—'} / {ex.modelo || '—'}
                          </td>
                          <td>
                            <span className="status-pill status-pill-lilac">
                              {ex.estado || '—'}
                            </span>
                          </td>
                          <td className="mono-cell">
                            {ex.latencia_ms != null ? `${ex.latencia_ms} ms` : '—'}
                          </td>
                          <td className="mono-cell">
                            {ex.tokens_totales != null
                              ? ex.tokens_totales
                              : ex.tokens_entrada != null || ex.tokens_salida != null
                                ? `${ex.tokens_entrada || 0} / ${ex.tokens_salida || 0}`
                                : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
