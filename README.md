# ÓRBITA — Plataforma de Campañas, Observatorio GEO y Marketing con Evidencia

**ÓRBITA** es una plataforma web multi-organización diseñada para que agencias, empresas turísticas, equipos de marketing y pymes planifiquen, monitoreen y analicen campañas con **evidencia trazable**, separando estrictamente el dato observado de las sugerencias generadas por inteligencia artificial y manteniendo siempre la revisión humana.

---

## Stack tecnológico real

- **Frontend (`frontend/`):** React 18 + Vite 6 + React Router 7 + Lucide Icons + `qrcode.react`. Incluye 13 rutas, entre ellas `/historial` (Historial Operativo), `/dashboard` (Supervisión de equipo para administrador) y `/campanas` (Piloto Visual de Campaña multi-layout con foto de producto opcional, carga de Libro de Marca en PDF, visor visual de agentes `AgentResultViewer` y guardado transaccional vía `POST /api/campaigns/pilot-commit`).
- **Backend (`backend/`):** Node.js + Express 4 en arquitectura por capas (`routes` → `controllers` → `services` → `models`), autenticación propia con `bcrypt` + JWT (con revocación real en `POST /api/auth/logout`), RBAC por organización, `helmet`, `cors` y `express-rate-limit`.
- **Base de datos (`supabase/migrations/` y `database/`):** PostgreSQL alojado en Supabase conectado directamente desde Express con `pg` (sin usar Supabase Auth ni Data API desde el frontend).
- **Inteligencia Artificial y búsqueda (`backend/src/services/ai/` e `integrations/`):**
  - Proveedores de IA intercambiables: **DeepSeek** (`deepseek-chat`) o **Google Gemini** (`gemini-2.5-flash`) mediante `AI_PROVIDER`.
  - Generación de imágenes para el Piloto Visual con **Cloudflare Workers AI** (`@cf/black-forest-labs/flux-1-schnell`) mediante `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN`.
  - Búsqueda web pública con **Tavily Search** (`TAVILY_API_KEY`).
  - Carga de **Libro de Marca en PDF** (`pdf-parse`) por organización.
  - 10 agentes especializados (8 base + `team_supervision` y `campaign_pilot`) en `backend/src/services/agents/`, con registro auditable en `ejecuciones_ia`. El catálogo se consulta en `GET /api/agents`.
- **Automatización (`n8n/`):** 3 flujos exportados en JSON (Observatorio GEO programado, monitoreo de campañas y alertas, y solicitudes de eliminación de datos bajo la Ley N.° 8968 de Costa Rica). Son diseños visuales/arquitectónicos; no hay instancia de n8n Cloud activa.

---

## Instalación y puesta en marcha local

### 1. Clonar el repositorio e instalar dependencias
```bash
git clone https://github.com/1hellen0/orbita.git
cd orbita

# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configurar variables de entorno
Copia los archivos de ejemplo (nunca subas `.env` reales al repositorio):

- **Backend:** copia `backend/.env.example` a `backend/.env` y completa:
  - `DATABASE_URL` (conexión PostgreSQL a Supabase / `orbita dev`)
  - `JWT_SECRET` (secreto aleatorio largo)
  - `CORS_ORIGIN=http://localhost:5173`
  - `AI_PROVIDER=deepseek` (o `gemini`) junto con `DEEPSEEK_API_KEY` / `GEMINI_API_KEY` y `TAVILY_API_KEY`
  - `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` *(opcionales, para generación de imágenes del Piloto Visual)*
- **Frontend:** copia `frontend/.env.example` a `frontend/.env`:
  - `VITE_API_URL=http://localhost:3001/api`

### 3. Aplicar migraciones y datos de prueba (seed)
Ejecuta en orden contra tu base de datos PostgreSQL:
1. `supabase/migrations/20261204000000_initial_schema.sql`
2. `supabase/migrations/20261204130000_revoke_data_api_roles.sql`
3. `supabase/migrations/20261205000000_campaign_geo_governance_v2.sql`
4. `supabase/migrations/20261208000000_revoked_tokens.sql`
5. `supabase/migrations/20261210000000_ejecuciones_ia_resultado_json.sql`
6. `supabase/migrations/20261210000001_informes_resumen.sql`
7. `supabase/migrations/20261211000000_organizaciones_libro_marca.sql`
8. `database/seeds/seed.sql` *(crea la organización demo y los 4 usuarios por rol)*

### 4. Arrancar en desarrollo local
```bash
# Terminal 1 — Backend (http://localhost:3001)
cd backend
npm start

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### 5. Ejecutar pruebas automatizadas y build
```bash
# Pruebas unitarias e integración del backend (15 suites / 69 tests)
cd backend && npm test

# Build de producción del frontend
cd frontend && npm run build
```

---

## Roles y credenciales demo (`database/seeds/seed.sql`)

> Contraseña de prueba local para los 4 usuarios demo del seed: `password` *(solo para desarrollo/evaluación; no usar en producción).*

| Rol | Correo demo | ¿Qué puede hacer en ÓRBITA? |
| :--- | :--- | :--- |
| **Administrador** | `admin.demo@orbita.example` | Control total de la organización: crea y edita campañas, tareas, metas KPI, métricas, marcas, competidores, consultas GEO, ejecuta los 10 agentes de IA, convierte sugerencias en tareas y consulta `/auditoria`. |
| **Analista** | `analista.demo@orbita.example` | Operación diaria completa: crea y gestiona campañas, tareas, metas, métricas, marcas, competidores, consultas GEO y ejecuta agentes de IA (no accede a la bitácora de `/auditoria`). |
| **Cliente** | `cliente.demo@orbita.example` | Consulta campañas, historial, Observatorio GEO y Mapa de Ecos en modo **solo lectura**, y puede hacer preguntas en el Chat de marketing (`/chat`) sin modificar datos ni ejecutar agentes operativos. |
| **Auditor** | `auditor.demo@orbita.example` | Acceso de **solo lectura** a toda la organización y acceso dedicado a `/auditoria` para verificar trazabilidad de eventos de seguridad y ejecuciones de IA (bloqueado con `403` ante cualquier escritura). |

---

## URLs públicas de producción

| Servicio | Plataforma | URL |
| :--- | :--- | :--- |
| **Frontend (SPA)** | Vercel | https://orbita-nu-six.vercel.app |
| **Backend (API REST)** | Render | https://orbita-h8lg.onrender.com |
| **Automatizaciones** | n8n | Diseño visual/arquitectónico en `n8n/` (sin instancia Cloud activa) |
