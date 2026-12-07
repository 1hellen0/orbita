import { Routes, Route, Link } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RecoverPasswordPage from './pages/RecoverPasswordPage';
import LegalPage from './pages/LegalPage';
import ProfilePrivacyPage from './pages/ProfilePrivacyPage';
import ProtectedRoute from './routes/ProtectedRoute';
import BrandLogo from './components/BrandLogo';

function BasePlaceholderPage({ title, description }) {
  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div className="header-actions" style={{ display: 'flex' }}>
            <Link to="/perfil" className="btn btn-secondary">
              Perfil y privacidad
            </Link>
            <Link to="/" className="btn btn-secondary">
              Volver a inicio
            </Link>
          </div>
        </div>
      </header>
      <main className="base-main">
        <div className="container">
          <div className="card">
            <h1 className="section-heading">{title}</h1>
            <p className="card-text">{description}</p>
          </div>
        </div>
      </main>
    </div>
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
        path="/perfil"
        element={
          <ProtectedRoute>
            <ProfilePrivacyPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <BasePlaceholderPage
              title="Panel privado de Órbita"
              description="Tablero por rol, campañas, Observatorio GEO y Mapa de Ecos en construcción (siguiente fase)."
            />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
