import { Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RecoverPasswordPage from './pages/RecoverPasswordPage';
import LegalPage from './pages/LegalPage';
import ProfilePrivacyPage from './pages/ProfilePrivacyPage';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import ProtectedRoute from './routes/ProtectedRoute';
import AppLayout from './components/AppLayout';

function ModulePlaceholderPage({ title, description }) {
  return (
    <AppLayout>
      <div className="container" style={{ padding: '40px 24px' }}>
        <div className="card" style={{ background: '#EFE9DC' }}>
          <div className="eyebrow">MÓDULO EN CONSTRUCCIÓN</div>
          <h1 className="section-heading">{title}</h1>
          <p className="card-text">{description}</p>
        </div>
      </div>
    </AppLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/contacto" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/recuperar-contrasena" element={<RecoverPasswordPage />} />
      <Route path="/legal" element={<LegalPage />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/campanas"
        element={
          <ProtectedRoute>
            <ModulePlaceholderPage
              title="Campañas"
              description="Gestión de campañas, metas KPI, métricas, alertas y tareas (siguiente fase)."
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/historial"
        element={
          <ProtectedRoute>
            <HistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/geo"
        element={
          <ProtectedRoute>
            <ModulePlaceholderPage
              title="GEO y Competencia"
              description="Observatorio GEO, Mapa de Ecos y seguimiento de competidores (siguiente fase)."
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <ModulePlaceholderPage
              title="Chat y Agentes"
              description="Chat conversacional con contexto declarado y ejecución de los 8 agentes de IA (siguiente fase)."
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/auditoria"
        element={
          <ProtectedRoute allowedRoles={['administrador', 'auditor']}>
            <ModulePlaceholderPage
              title="Auditoría y Gobernanza"
              description="Bitácora de eventos de auditoría saneados por organización (siguiente fase)."
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/perfil"
        element={
          <ProtectedRoute>
            <ProfilePrivacyPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
