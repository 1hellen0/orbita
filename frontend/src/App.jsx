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
import ChatPage from './pages/ChatPage';
import GeoCompetitorsPage from './pages/GeoCompetitorsPage';
import CampaignsPage from './pages/CampaignsPage';
import AuditGovernancePage from './pages/AuditGovernancePage';
import ChartsPage from './pages/ChartsPage';
import TeamManagementPage from './pages/TeamManagementPage';
import ProtectedRoute from './routes/ProtectedRoute';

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
            <CampaignsPage />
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
            <GeoCompetitorsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <ChatPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/auditoria"
        element={
          <ProtectedRoute allowedRoles={['administrador', 'auditor']}>
            <AuditGovernancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/graficos"
        element={
          <ProtectedRoute>
            <ChartsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/equipo"
        element={
          <ProtectedRoute allowedRoles={['administrador']}>
            <TeamManagementPage />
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
