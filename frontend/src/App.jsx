import { Routes, Route, Link } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import BrandLogo from './components/BrandLogo';

function BasePlaceholderPage({ title, description }) {
  return (
    <div className="base-page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/" className="btn btn-secondary">
            Volver a inicio
          </Link>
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
      <Route
        path="/login"
        element={
          <BasePlaceholderPage
            title="Iniciar sesión"
            description="Módulo de acceso en construcción (siguiente fase)."
          />
        }
      />
      <Route
        path="/register"
        element={
          <BasePlaceholderPage
            title="Crear cuenta"
            description="Módulo de registro con aceptación de términos y privacidad en construcción (siguiente fase)."
          />
        }
      />
      <Route
        path="/legal"
        element={
          <BasePlaceholderPage
            title="Política de privacidad y términos"
            description="Documentos legales alineados a la Ley N.° 8968 de Costa Rica (siguiente fase)."
          />
        }
      />
      <Route
        path="/dashboard"
        element={
          <BasePlaceholderPage
            title="Panel privado de Órbita"
            description="Tablero por rol, campañas, Observatorio GEO y Mapa de Ecos en construcción (siguiente fase)."
          />
        }
      />
    </Routes>
  );
}
