import { useEffect, useState } from 'react';
import { Users, Sparkles } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { campaignsApi, agentsApi, organizationsApi } from '../services/api';

export default function TeamManagementPage() {
  const { user } = useAuth();
  const orgName = user?.organizacion_nombre || 'tu organización';

  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState([]);
  const [orgMembers, setOrgMembers] = useState([]);
  const [teamWorkload, setTeamWorkload] = useState([]);
  const [teamActivity, setTeamActivity] = useState([]);
  const [activityCampaignFilter, setActivityCampaignFilter] = useState('');
  const [teamActivityLoading, setTeamActivityLoading] = useState(false);

  const [teamAiLoading, setTeamAiLoading] = useState(false);
  const [teamAiResult, setTeamAiResult] = useState(null);
  const [teamAiError, setTeamAiError] = useState('');

  const [memberForm, setMemberForm] = useState({
    nombre: '',
    correo: '',
    password: '',
    rol: 'analista',
  });
  const [memberBusy, setMemberBusy] = useState('');
  const [memberError, setMemberError] = useState('');
  const [memberNotice, setMemberNotice] = useState('');

  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const refreshTeamAdminData = async () => {
    const [memRes, workRes] = await Promise.allSettled([
      organizationsApi.listMembers(),
      campaignsApi.getTeamWorkload(),
    ]);
    if (memRes.status === 'fulfilled' && memRes.value) {
      setOrgMembers(memRes.value.items || []);
    }
    if (workRes.status === 'fulfilled' && workRes.value) {
      setTeamWorkload(workRes.value.miembros || []);
    }
  };

  useEffect(() => {
    let active = true;
    async function loadTeamPage() {
      setLoading(true);
      try {
        const [campRes, memRes, workRes, actRes] = await Promise.allSettled([
          campaignsApi.list(),
          organizationsApi.listMembers(),
          campaignsApi.getTeamWorkload(),
          campaignsApi.getTeamActivity(),
        ]);
        if (!active) return;

        if (campRes.status === 'fulfilled') {
          const list = Array.isArray(campRes.value)
            ? campRes.value
            : campRes.value?.items || campRes.value?.campanas || [];
          setCampaigns(list);
        }
        if (memRes.status === 'fulfilled' && memRes.value) {
          setOrgMembers(memRes.value.items || []);
        }
        if (workRes.status === 'fulfilled' && workRes.value) {
          setTeamWorkload(workRes.value.miembros || []);
        }
        if (actRes.status === 'fulfilled' && actRes.value) {
          setTeamActivity(actRes.value.actividad || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadTeamPage();
    return () => {
      active = false;
    };
  }, []);

  const handleAnalyzeTeamWorkload = async () => {
    if (teamAiLoading) return;
    setTeamAiLoading(true);
    setTeamAiError('');
    setTeamAiResult(null);
    try {
      const res = await agentsApi.runAgent('team-supervision', {});
      setTeamAiResult(res?.resultado || res);
    } catch (err) {
      setTeamAiError(
        err.message || 'No se pudo analizar la carga del equipo con IA en este momento.'
      );
    } finally {
      setTeamAiLoading(false);
    }
  };

  const handleCreateMember = async (e) => {
    e.preventDefault();
    setMemberBusy('create');
    setMemberError('');
    setMemberNotice('');
    try {
      await organizationsApi.createMember(memberForm);
      setMemberForm({ nombre: '', correo: '', password: '', rol: 'analista' });
      setMemberNotice('Miembro agregado correctamente a la organización.');
      await refreshTeamAdminData();
    } catch (err) {
      setMemberError(err.message || 'No se pudo agregar al miembro.');
    } finally {
      setMemberBusy('');
    }
  };

  const handleUpdateMember = async (targetUserId, payload) => {
    setMemberBusy(targetUserId);
    setMemberError('');
    setMemberNotice('');
    try {
      await organizationsApi.updateMember(targetUserId, payload);
      setMemberNotice('Permisos del miembro actualizados.');
      await refreshTeamAdminData();
    } catch (err) {
      setMemberError(err.message || 'No se pudo actualizar el miembro.');
    } finally {
      setMemberBusy('');
    }
  };

  const handleDeleteMember = (targetUserId, memberName) => {
    setConfirmState({
      title: 'Quitar miembro',
      message: `¿Seguro que deseas retirar la membresía de "${memberName}" de ${orgName}?`,
      confirmLabel: 'Sí, quitar',
      onConfirm: async () => {
        setConfirmLoading(true);
        setMemberBusy(targetUserId);
        setMemberError('');
        setMemberNotice('');
        try {
          await organizationsApi.deleteMember(targetUserId);
          setMemberNotice(`Se retiró la membresía de ${memberName}.`);
          await refreshTeamAdminData();
          setConfirmState(null);
        } catch (err) {
          setMemberError(err.message || 'No se pudo retirar al miembro.');
        } finally {
          setMemberBusy('');
          setConfirmLoading(false);
        }
      },
    });
  };

  return (
    <AppLayout>
      <div className="container dash-container">
        <section className="dash-header">
          <div>
            <div className="eyebrow">
              <Users size={15} /> SOLO ADMINISTRADOR · {orgName}
            </div>
            <h1 className="dash-title">Equipo y Roles</h1>
            <p className="dash-subtitle">
              Administra miembros, roles de acceso, carga operativa y actividad reciente en{' '}
              {orgName}.
            </p>
          </div>
          <div className="dash-header-actions">
            <button
              type="button"
              className="btn btn-primary btn-pill"
              disabled={teamAiLoading}
              onClick={handleAnalyzeTeamWorkload}
            >
              <Sparkles size={15} />
              {teamAiLoading ? 'Analizando equipo...' : 'Analizar carga del equipo con IA'}
            </button>
          </div>
        </section>

        {loading ? (
          <p className="hero-note">Cargando miembros y actividad de {orgName}...</p>
        ) : (
          <>
            {/* 1. Gestión de equipo y roles (CRUD) */}
            <section className="team-activity-block" style={{ marginTop: 0 }}>
              <div className="team-activity-head">
                <div>
                  <div className="eyebrow">MEMBRESÍAS Y PERMISOS</div>
                  <h2 className="card-title" style={{ marginBottom: 2 }}>
                    Gestión de equipo y roles
                  </h2>
                  <p className="hero-note">
                    Agrega miembros, cambia su rol o activa/desactiva su acceso en {orgName}.
                  </p>
                </div>
              </div>

              {memberError && (
                <div className="form-alert form-alert-error" role="alert" style={{ marginBottom: 12 }}>
                  {memberError}
                </div>
              )}
              {memberNotice && (
                <div className="form-alert form-alert-success" role="status" style={{ marginBottom: 12 }}>
                  {memberNotice}
                </div>
              )}

              <form className="team-mgmt-form" onSubmit={handleCreateMember}>
                <div>
                  <label htmlFor="member-nombre" className="form-label">
                    Nombre
                  </label>
                  <input
                    id="member-nombre"
                    type="text"
                    className="form-input"
                    required
                    minLength={2}
                    placeholder="Ej. Ana Pérez"
                    value={memberForm.nombre}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, nombre: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-correo" className="form-label">
                    Correo
                  </label>
                  <input
                    id="member-correo"
                    type="email"
                    className="form-input"
                    required
                    placeholder="ana@empresa.com"
                    value={memberForm.correo}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, correo: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-password" className="form-label">
                    Contraseña inicial
                  </label>
                  <input
                    id="member-password"
                    type="password"
                    className="form-input"
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                    value={memberForm.password}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, password: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="member-rol" className="form-label">
                    Rol
                  </label>
                  <select
                    id="member-rol"
                    className="form-input"
                    value={memberForm.rol}
                    onChange={(e) => setMemberForm((prev) => ({ ...prev, rol: e.target.value }))}
                  >
                    <option value="administrador">Administrador</option>
                    <option value="analista">Analista</option>
                    <option value="cliente">Cliente</option>
                    <option value="auditor">Auditor</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  disabled={memberBusy === 'create'}
                >
                  {memberBusy === 'create' ? 'Agregando...' : 'Agregar miembro'}
                </button>
              </form>

              {orgMembers.length === 0 ? (
                <p className="card-text">No hay miembros registrados en esta organización.</p>
              ) : (
                <div className="audit-table-wrap" style={{ marginTop: 16 }}>
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Miembro</th>
                        <th>Rol</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgMembers.map((m) => {
                        const isSelf = m.usuario_id === user?.id;
                        const isRowBusy = memberBusy === m.usuario_id;
                        return (
                          <tr key={m.usuario_id}>
                            <td>
                              <strong>{m.nombre}</strong>
                              <div className="hero-note">{m.correo}</div>
                            </td>
                            <td>
                              <select
                                aria-label={`Rol de ${m.nombre}`}
                                className="form-input team-mgmt-role-select"
                                value={m.rol}
                                disabled={isSelf || isRowBusy}
                                onChange={(e) =>
                                  handleUpdateMember(m.usuario_id, { rol: e.target.value })
                                }
                              >
                                <option value="administrador">administrador</option>
                                <option value="analista">analista</option>
                                <option value="cliente">cliente</option>
                                <option value="auditor">auditor</option>
                              </select>
                            </td>
                            <td>
                              <span
                                className={
                                  m.activo
                                    ? 'status-pill status-pill-volt'
                                    : 'status-pill status-pill-lilac'
                                }
                              >
                                {m.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              <div className="team-mgmt-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                  disabled={isSelf || isRowBusy}
                                  onClick={() =>
                                    handleUpdateMember(m.usuario_id, { activo: !m.activo })
                                  }
                                >
                                  {m.activo ? 'Desactivar' : 'Activar'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                  disabled={isSelf || isRowBusy}
                                  onClick={() => handleDeleteMember(m.usuario_id, m.nombre)}
                                >
                                  Quitar
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* 2. Supervisión de carga del equipo */}
            <section className="dash-section" style={{ marginTop: 28 }}>
              <h2 className="section-heading" style={{ fontSize: '1.5rem', marginBottom: 14 }}>
                Supervisión de carga del equipo
              </h2>

              {teamAiError && (
                <div className="form-alert form-alert-error" role="alert" style={{ marginBottom: 14 }}>
                  {teamAiError}
                </div>
              )}

              {teamWorkload.length === 0 ? (
                <div className="card dash-empty">
                  <p className="card-text">No se encontraron miembros activos en la organización.</p>
                </div>
              ) : (
                <div className="grid-2" style={{ marginBottom: 18 }}>
                  {teamWorkload.map((member) => (
                    <article key={member.usuario_id} className="geo-editorial-card">
                      <div className="dash-camp-top">
                        <strong>{member.nombre}</strong>
                        <span className="status-pill status-pill-lilac">{member.rol}</span>
                      </div>
                      <span className="hero-note">{member.correo}</span>
                      <div className="audience-pills">
                        <span className="pill">Campañas: {member.campanas.length}</span>
                        <span className="pill pill-dato">
                          Pendientes: {member.tareas.pendientes}
                        </span>
                        <span className="pill">Completadas: {member.tareas.completadas}</span>
                      </div>
                      {member.campanas.length > 0 && (
                        <p className="card-text" style={{ fontSize: '0.84rem' }}>
                          <strong>En:</strong>{' '}
                          {member.campanas.map((c) => `${c.nombre} (${c.estado})`).join(' · ')}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {teamAiResult && (
                <div className="history-ai-box">
                  <div className="login-roles-header">
                    <Sparkles size={16} color="#E6FF3A" />
                    <span className="login-roles-label">
                      DIAGNÓSTICO EJECUTIVO DE EQUIPO · REVISIÓN HUMANA REQUERIDA
                    </span>
                  </div>
                  <p className="login-roles-text">{teamAiResult.resumen_general}</p>
                  {Array.isArray(teamAiResult.cuellos_de_botella) &&
                    teamAiResult.cuellos_de_botella.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div className="login-roles-label">CUELLOS DE BOTELLA</div>
                        <ul className="legal-list" style={{ color: '#F5F0E6', marginTop: 6 }}>
                          {teamAiResult.cuellos_de_botella.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  {Array.isArray(teamAiResult.recomendaciones) &&
                    teamAiResult.recomendaciones.length > 0 && (
                      <div>
                        <div className="login-roles-label">RECOMENDACIONES DE REASIGNACIÓN</div>
                        <ul className="legal-list" style={{ color: '#E6FF3A', marginTop: 6 }}>
                          {teamAiResult.recomendaciones.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
              )}
            </section>

            {/* 3. Actividad reciente del equipo por campaña */}
            <section className="team-activity-block">
              <div className="team-activity-head">
                <div>
                  <h2 className="card-title" style={{ marginBottom: 2 }}>
                    Actividad reciente del equipo
                  </h2>
                  <p className="hero-note">
                    Línea de tiempo real de campañas, tareas, ejecuciones de IA y auditoría.
                  </p>
                </div>
                <select
                  aria-label="Filtrar actividad del equipo por campaña"
                  className="form-input team-activity-select"
                  value={activityCampaignFilter}
                  onChange={async (e) => {
                    const nextCampId = e.target.value;
                    setActivityCampaignFilter(nextCampId);
                    setTeamActivityLoading(true);
                    try {
                      const res = await campaignsApi.getTeamActivity(nextCampId || null);
                      setTeamActivity(res?.actividad || []);
                    } catch (_err) {
                      setTeamActivity([]);
                    } finally {
                      setTeamActivityLoading(false);
                    }
                  }}
                >
                  <option value="">Todas las campañas</option>
                  {campaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {teamActivityLoading ? (
                <p className="hero-note">Cargando actividad reciente...</p>
              ) : teamActivity.length === 0 ? (
                <p className="card-text">
                  No hay actividad registrada para este filtro todavía.
                </p>
              ) : (
                <ul className="team-activity-list">
                  {teamActivity.map((ev) => (
                    <li key={ev.id} className="team-activity-item">
                      <div className="team-activity-main">
                        <div className="team-activity-meta">
                          <strong>{ev.usuario_nombre}</strong>
                          <span className="status-pill status-pill-lilac">{ev.usuario_rol}</span>
                          {ev.campana_nombre && (
                            <span className="pill">{ev.campana_nombre}</span>
                          )}
                        </div>
                        <p className="card-text">{ev.descripcion}</p>
                      </div>
                      <span className="mono-cell team-activity-date">
                        {ev.fecha
                          ? new Date(ev.fecha).toLocaleString('es-CR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel || 'Sí, eliminar'}
        loading={confirmLoading}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
      />
    </AppLayout>
  );
}
