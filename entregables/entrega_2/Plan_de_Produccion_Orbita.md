# Plan de Producción — ÓRBITA

---

## 1. Portada e índice

- **Proyecto:** ÓRBITA — Plataforma de Campañas, Observatorio GEO y Marketing con Evidencia
- **Programa:** Programa de Desarrollo Web Full Stack — FWD Costa Rica
- **Estudiante:** Hellen Quesada (`1hellen0`)
- **Grupo:** Individual — Hellen Quesada Rojas
- **Profesor:** Barry Vega
- **Fecha:** Diciembre 2026
- **Repositorio GitHub:** https://github.com/1hellen0/orbita
- **URL pública del Frontend (Vercel):** https://orbita-nu-six.vercel.app
- **URL pública de la API Backend (Render):** https://orbita-h8lg.onrender.com
- **n8n:** Diseño visual/arquitectónico en `n8n/` (sin instancia Cloud activa)

### Índice
1. [Portada e índice](#1-portada-e-índice)
2. [Introducción](#2-introducción)
3. [Objetivos](#3-objetivos)
4. [Arquitectura de producción](#4-arquitectura-de-producción)
5. [Selección de proveedores](#5-selección-de-proveedores)
6. [Tabla comparativa](#6-tabla-comparativa)
7. [Estimación de costos](#7-estimación-de-costos)
8. [Variables de entorno](#8-variables-de-entorno)
9. [Base de datos en producción](#9-base-de-datos-en-producción)
10. [Proceso de despliegue](#10-proceso-de-despliegue)
11. [Dominio y HTTPS](#11-dominio-y-https)
12. [Seguridad](#12-seguridad)
13. [Respaldos](#13-respaldos)
14. [Monitoreo y registros](#14-monitoreo-y-registros)
15. [Plan de reversión](#15-plan-de-reversión)
16. [Pruebas posteriores](#16-pruebas-posteriores)
17. [Limitaciones y riesgos](#17-limitaciones-y-riesgos)
18. [Conclusiones](#18-conclusiones)

---

## 2. Introducción

**ÓRBITA** es una plataforma web Full Stack multi-organización que permite a agencias, empresas turísticas, equipos de marketing y pymes planificar, monitorear y analizar campañas de marketing con **evidencia trazable**, combinando gestión operativa (campañas, metas KPI, métricas, alertas y tareas), observabilidad en motores generativos (**Observatorio GEO** y **Mapa de Ecos**), chat de marketing con contexto declarado y 10 agentes de IA con supervisión humana obligatoria.

Poner ÓRBITA en producción significa migrar el sistema desde un entorno local (`localhost:5173` / `localhost:3001`) hacia servicios gestionados en la nube accesibles por **HTTPS desde cualquier navegador (escritorio y móvil)**, asegurando aislamiento de credenciales en el servidor, persistencia real en PostgreSQL, control de acceso por roles (RBAC), revocación real de tokens al cerrar sesión y cumplimiento práctico de la Ley N.° 8968 de Costa Rica.

---

## 3. Objetivos

### 3.1 Objetivo general
Planificar, configurar y verificar la puesta en producción de ÓRBITA (Frontend, Backend API, Base de Datos PostgreSQL, Agentes de IA, Tavily Search y Workflows de n8n), garantizando disponibilidad pública sobre HTTPS, seguridad de credenciales y trazabilidad operativa.

### 3.2 Objetivos específicos
- Justificar la selección de proveedores de alojamiento para cada componente del sistema (`Vercel`, `Render`, `Supabase PostgreSQL`, `n8n Cloud`, `DeepSeek / Gemini` y `Tavily`).
- Definir la gestión segura de variables de entorno sin exponer secretos en el repositorio ni en el navegador.
- Documentar el flujo de despliegue continuo desde GitHub (`develop` → `main`), respaldos, monitoreo y plan de reversión ante fallos.
- Establecer la lista de verificación de pruebas posteriores al despliegue sobre las URLs públicas y las credenciales de prueba por rol.

---

## 4. Arquitectura de producción

ÓRBITA sigue una arquitectura desacoplada donde el navegador nunca se comunica directamente con la base de datos ni con las APIs de IA; toda solicitud autenticada pasa por el Backend Express.

```mermaid
flowchart LR
    U["Usuario (Desktop / Móvil)"] -->|HTTPS| FE["Frontend SPA\nReact + Vite\n(Vercel)"]
    FE -->|"HTTPS REST + JWT\nCORS restringido"| BE["Backend API\nNode.js + Express\n(Render)"]
    N8N["n8n (diseño visual)\n3 Workflows\n(wf-01, wf-02, wf-03)"] -.->|"HTTPS REST + JWT (diseño)"| BE
    BE -->|"SSL / pg pool\n(Sin Data API)"| DB[("PostgreSQL\nSupabase\n26 tablas + tokens_revocados")]
    BE -->|"HTTPS API Key"| AI["Proveedor IA\nDeepSeek / Gemini / Cloudflare FLUX.1\n(aiProvider.js)"]
    BE -->|"HTTPS API Key"| TAV["Tavily Search API\n(Búsqueda web)"]
```

---

## 5. Selección de proveedores

| Componente | Proveedor elegido | Justificación técnica y operativa |
| :--- | :--- | :--- |
| **Frontend (`frontend/`)** | **Vercel** | Despliegue automático desde GitHub, CDN global, HTTPS nativo y soporte directo de SPA mediante `frontend/vercel.json` (`/(.*) -> /index.html`). |
| **Backend (`backend/`)** | **Render (Web Service)** | Despliegue continuo desde GitHub con `Root Directory: backend`, `Start Command: npm start` (`node src/server.js`), soporte Node `>=20.0.0`, HTTPS automático y panel integrado de variables de entorno y logs. |
| **Base de datos SQL** | **Supabase (PostgreSQL directo)** | PostgreSQL gestionado con conexión directa vía `DATABASE_URL` + SSL desde Express (`pg`). **Data API y Supabase Auth deshabilitados** para mantener el control total en el backend propio. |
| **Workflows (`n8n/`)** | **n8n (diseño visual; sin instancia Cloud activa)** | Permite importar directamente los 3 JSON del repositorio (`wf-01`, `wf-02`, `wf-03`), ejecutar disparadores `Schedule` y `Webhook` sobre HTTPS y gestionar variables (`ORB_API_URL`, `ORB_N8N_EMAIL`, `ORB_N8N_PASSWORD`) sin exponerlas en el código. |
| **Agentes de IA** | **DeepSeek (`deepseek-chat`) / Google Gemini (`gemini-2.5-flash`)** | Intercambiables mediante `AI_PROVIDER` en `backend/src/services/ai/aiProvider.js`. Costo reducido por token, modo JSON estructurado y timeouts controlados (`AbortController`). Visor estructurado de resultados (`AgentResultViewer`) en frontend y Piloto Visual multi-layout (`vitrina`, `split`, `hero`, `fondo`) con foto de producto opcional. |
| **Generación de imágenes** | **Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`)** | Generación de fondos/piezas publicitarias para el Piloto Visual de Campaña con timeout controlado y fallback limpio cuando no se adjunta foto de producto. |
| **Búsqueda web** | **Tavily Search API** | Plan gratuito con cuota mensual apta para demostración académica y respuestas limpias orientadas a agentes de IA (`POST https://api.tavily.com/search`). |

---

## 6. Tabla comparativa

| Componente | Alternativa elegida | Alternativa comparada | Motivo de la elección |
| :--- | :--- | :--- | :--- |
| **Frontend** | **Vercel** | Netlify / Cloudflare Pages | Integración inmediata con Vite + React, previews automáticos por rama y configuración trivial de rewrites SPA (`vercel.json`). |
| **Backend** | **Render** | Railway / Koyeb | Plan gratuito estable para APIs Express con despliegue directo desde GitHub, TLS automático y logs claros en consola. |
| **Base de datos** | **Supabase PostgreSQL** | Aiven / Railway Postgres | PostgreSQL 15+ listo en minutos, editor SQL integrado para migraciones, backups diarios y compatibilidad estándar con `pg`. |
| **Automatización** | **n8n (diseño visual; sin instancia activa)** | Self-hosted en Render/VPS o n8n Cloud | Los JSON de `n8n/` documentan el diseño de los tres flujos; una instancia (Cloud o self-hosted) queda como trabajo futuro para ejecutarlos. |
| **Proveedor IA** | **DeepSeek / Gemini** | OpenAI GPT-4o | Mejor relación costo/rendimiento para entorno académico y flexibilidad de cambio por variable de entorno (`AI_PROVIDER`). |

---

## 7. Estimación de costos

| Servicio | Plan elegido | Costo mensual estimado (USD) | Comportamiento al escalar |
| :--- | :--- | :---: | :--- |
| **Vercel (Frontend)** | Hobby (Gratuito) | \$0 | Escala a Vercel Pro (\$20/mes) si supera ancho de banda o requiere equipo comercial. |
| **Render (Backend)** | Free Web Service | \$0 | En plan Free se suspende tras ~15 min de inactividad (cold start). Al crecer, migrar a Starter (\$7/mes) para disponibilidad 24/7 sin latencia inicial. |
| **Supabase (PostgreSQL)** | Free Tier | \$0 | 500 MB de almacenamiento en Free; al crecer migrar a Pro (\$25/mes) con respaldos PITR y mayor cómputo. |
| **n8n** | No contratado (diseño visual) | \$0 | Para ejecutar los flujos: plan n8n Cloud Starter (~€20/mes) o instancia self-hosted en VPS (\$6/mes). |
| **DeepSeek / Gemini + Tavily** | Pay-as-you-go / Free Tier | \$0 – \$5 | Costo proporcional a tokens y búsquedas; controlado mediante timeouts y registro de consumo en `ejecuciones_ia`. |
| **Total estimado (MVP / Demo)** | — | **\$0 – \$5 / mes** | Escalado progresivo sin cambiar arquitectura ni código. |

---

## 8. Variables de entorno

> **Regla de seguridad:** Nunca se documentan ni versionan valores reales de secretos, contraseñas o claves API; únicamente se listan los nombres de las variables y la plataforma donde se configuran.

### Backend (Render — Environment Variables)
- `PORT` (asignado automáticamente por Render)
- `NODE_ENV` (`production`)
- `DATABASE_URL` (cadena PostgreSQL de Supabase con SSL)
- `DB_SSL` (`true`)
- `JWT_SECRET` (secreto criptográfico aleatorio de >= 64 caracteres)
- `JWT_EXPIRES_IN` (`8h`)
- `CORS_ORIGIN` (URL pública HTTPS de Vercel, soporta múltiples orígenes separados por coma)
- `AI_PROVIDER` (`deepseek` o `gemini`)
- `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL` (`deepseek-chat`)
- `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-2.5-flash`)
- `TAVILY_API_KEY`
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` *(opcional: habilita generación de imágenes con `@cf/black-forest-labs/flux-1-schnell` en el Piloto Visual)*

### Frontend (Vercel — Environment Variables)
- `VITE_API_URL` (URL pública del backend en Render terminada en `/api`)

### n8n Cloud (Variables de entorno / Credenciales)
- `ORB_API_URL` (URL base del backend en Render)
- `ORB_N8N_EMAIL` (correo de usuario de servicio/administrador)
- `ORB_N8N_PASSWORD` (contraseña del usuario de servicio)

---

## 9. Base de datos en producción

- **Motor:** PostgreSQL gestionado en Supabase (entorno `orbita dev` / producción).
- **Esquema real:** 26 tablas relacionales + 12 tipos `ENUM` definidos en `supabase/migrations/20261205000000_campaign_geo_governance_v2.sql`, más las migraciones incrementales `20261208000000_revoked_tokens.sql` (`tokens_revocados` para revocación real de JWT al cerrar sesión), `20261210000000_ejecuciones_ia_resultado_json.sql` (`resultado_json` en `ejecuciones_ia`), `20261210000001_informes_resumen.sql` (`resumen` en `informes`) y `20261211000000_organizaciones_libro_marca.sql` (`libro_marca_json` en `organizaciones`, con carga de Libro de Marca en PDF mediante `pdf-parse`).
- **Carga de datos iniciales:** `database/seeds/seed.sql` (idempotente mediante UUIDs determinísticos y `ON CONFLICT DO NOTHING`) crea la organización demo `Órbita Demo Studio`, 4 usuarios demo (uno por rol), campaña demo y métricas iniciales.
- **Control de acceso:** Solo el servidor Express se conecta mediante `DATABASE_URL` sobre SSL. La Data API pública de Supabase permanece deshabilitada y el frontend no tiene `@supabase/supabase-js` instalado.

---

## 10. Proceso de despliegue

1. **Control de versiones (Git Flow):** todo desarrollo se realiza en ramas `feature/*` o `fix/*`, se integra en `develop` con `git merge --no-ff` tras pasar `npm test` (backend) y `npm run build` (frontend), y se promueve a `main` para liberación a producción.
2. **Despliegue del Backend en Render:**
   - Conectar repositorio `1hellen0/orbita` en Render (`New Web Service`).
   - Configurar `Root Directory: backend`, `Build Command: npm install`, `Start Command: npm start`, rama `main` (o `develop` en staging).
   - Cargar las variables de entorno de la Sección 8 y verificar `GET /api/health` → `200 OK` (`database: "connected"`).
3. **Despliegue del Frontend en Vercel:**
   - Importar `1hellen0/orbita` en Vercel con `Root Directory: frontend`, framework `Vite`, `Build Command: npm run build`, `Output Directory: dist`.
   - Configurar `VITE_API_URL` apuntando al backend en Render.
   - Actualizar `CORS_ORIGIN` en Render con la URL HTTPS definitiva de Vercel.
4. **Diseño de Workflows en n8n (sin despliegue activo):**
   - Los archivos `n8n/wf-01-observatorio-geo-programado.json`, `n8n/wf-02-monitoreo-campanas-alertas.json` y `n8n/wf-03-eliminacion-datos-ley8968.json` son diseños visuales/arquitectónicos. No hay instancia de n8n Cloud activa; los flujos no están desplegados ni activados. Los agentes de IA sí se ejecutan en vivo desde el backend.

---

## 11. Dominio y HTTPS

- **Frontend (Vercel):** https://orbita-nu-six.vercel.app *(HTTPS gestionado automáticamente por Vercel)*.
- **Backend API (Render):** https://orbita-h8lg.onrender.com *(HTTPS gestionado automáticamente por Render)*.
- **n8n:** sin instancia Cloud activa; diseño visual en `n8n/`. No hay URL de webhook desplegada.
- **Dominio propio:** Opcional (no requerido para el alcance actual; se utilizan los subdominios HTTPS oficiales `.vercel.app` y `.onrender.com`).

---

## 12. Seguridad

- **Autenticación propia:** Contraseñas cifradas con `bcrypt` (`10 rounds`), emisión de JWT firmados con `JWT_SECRET` y expiración (`8h`), y **revocación real en `POST /api/auth/logout`** almacenando el hash SHA-256 del token en `tokens_revocados` y validándolo en `authJwt.js`.
- **Protección contra fuerza bruta:** `express-rate-limit` aplicado sobre `POST /api/auth/login` (máximo 20 intentos cada 15 minutos por IP).
- **Control de acceso (RBAC + multi-tenant):** 4 roles (`administrador`, `analista`, `cliente`, `auditor`). `requireOrgMembership.js` valida pertenencia activa en PostgreSQL y refresca `req.user.rol` desde la BD en cada petición protegida.
- **Cabeceras y CORS:** `helmet()` habilitado, límite de payload `express.json({ limit: '8mb' })` (para soportar carga de foto de producto en el Piloto Visual y PDF de Libro de Marca) y `cors` restringido estrictamente a `CORS_ORIGIN`.
- **Protección de datos (Ley N.° 8968 de Costa Rica):** Aceptación explícita de Términos y Política de Privacidad registrada en `aceptaciones_documentos`, vista pública `/legal`, bitácora saneada `/auditoria` (sin contraseñas ni tokens) y flujo funcional de eliminación/anonimización en `/perfil` (`POST /api/governance/deletion-requests`).

---

## 13. Respaldos

- **Base de datos:** Supabase ejecuta respaldos automáticos diarios de PostgreSQL. Adicionalmente, antes de cada migración mayor se puede generar un respaldo lógico con `pg_dump` fuera del repositorio.
- **Código y esquema:** Respaldado completamente en GitHub (`1hellen0/orbita`), incluyendo todas las migraciones SQL en `supabase/migrations/`, el seed en `database/seeds/seed.sql` y los 3 workflows exportados en `n8n/`.
- **Restauración:** En caso de pérdida o corrupción, se restaura el snapshot desde el panel de Supabase o se reconstruye el esquema ejecutando las migraciones en orden cronológico + respaldo SQL.

---

## 14. Monitoreo y registros

- **Endpoint de salud:** `GET /api/health` verifica conectividad real con PostgreSQL (`SELECT 1`) y responde `200 OK` o `503` si falla la BD.
- **Logs de servidor:** Render centraliza la salida estándar y errores de Express (`errorHandler.js` registra código HTTP, ruta y mensaje saneado sin exponer stack traces ni secretos al cliente).
- **Auditoría interna:** ÓRBITA registra eventos de seguridad en `eventos_auditoria` y ejecuciones de IA (agente, proveedor, modelo, estado, latencia y tokens) en `ejecuciones_ia`, visibles en `/auditoria` para `administrador` y `auditor`.
- **Alertas de caída:** Revisión periódica de `/api/health` y notificaciones de fallo de despliegue en Render y Vercel.

---

## 15. Plan de reversión

1. **Frontend (Vercel):** Desde el panel de Deployments en Vercel, seleccionar el despliegue estable anterior y ejecutar **Instant Rollback** (toma segundos sin reconstruir).
2. **Backend (Render):** Desde el historial de Deploys en Render, seleccionar el último commit estable y ejecutar **Rollback to this deploy**, o ejecutar `git revert <commit>` en `main` y hacer `git push` para disparar un redespliegue limpio.
3. **Base de datos:** Las migraciones son aditivas (`CREATE TABLE IF NOT EXISTS`, `ADD VALUE IF NOT EXISTS`). Ante un error de datos, se restaura el respaldo previo en Supabase.

---

## 16. Pruebas posteriores

### 16.1 Calidad verificada en desarrollo (pre-despliegue)
- **Backend (`cd backend && npm test`):** `15 passed, 15 total` suites · `69 passed, 69 total` tests Jest (autenticación, logout/revocación JWT, gobernanza, campañas, GEO/Mapa de Ecos, 10 agentes y catálogo `GET /api/agents`, Supervisión de equipo, Piloto de campaña multi-layout + Cloudflare Workers AI, carga de Libro de Marca en PDF con `pdf-parse`, DeepSeek/Gemini, Tavily y RBAC).
- **Frontend (`cd frontend && npm run build`):** Compilación Vite sin errores ni warnings (`vite build` con `AgentResultViewer` y Piloto Visual multi-layout).

### 16.2 Credenciales de prueba por rol (`database/seeds/seed.sql`)
> Contraseña de prueba local/evaluación: `password` *(entregada únicamente para revisión del profesor)*.

| Rol | Correo | Alcance esperado en pruebas |
| :--- | :--- | :--- |
| `administrador` | `admin.demo@orbita.example` | Acceso completo a las 13 rutas, CRUD, ejecución de agentes IA, conversión IA→Tarea y `/auditoria`. |
| `analista` | `analista.demo@orbita.example` | CRUD de campañas/GEO y ejecución de agentes; `403` en `/auditoria`. |
| `cliente` | `cliente.demo@orbita.example` | Lectura en campañas/GEO/historial y uso del chat; `403` en escrituras operativas y `/auditoria`. |
| `auditor` | `auditor.demo@orbita.example` | Solo lectura global + acceso a `/auditoria`; `403` en escrituras y agentes. |

### 16.3 Lista de verificación sobre la URL pública
Verificación técnica sobre código y producción (capturas visuales finales pendientes de adjuntar en 16.4):
- [x] Frontend carga correctamente desde https://orbita-nu-six.vercel.app en computadora y en celular (`375x812`). *(Capturas pendientes en 16.4).*
- [x] Registro, inicio de sesión y cierre de sesión con revocación real de JWT funcionan correctamente. *(Capturas pendientes en 16.4).*
- [x] Vistas y rutas protegidas responden según el rol (`administrador`, `analista`, `cliente`, `auditor`). *(Capturas pendientes en 16.4).*
- [x] Agentes de IA responden desde producción (`https://orbita-h8lg.onrender.com`) y registran latencia/tokens en `/auditoria`. *(Capturas pendientes en 16.4).*
- [x] API externa Tavily devuelve resultados actualizados. *(Capturas pendientes en 16.4).*
- [x] Páginas `/legal` y `/perfil` (eliminación de cuenta Ley N.° 8968) disponibles y operativas. *(Capturas pendientes en 16.4).*
- [x] Vista `/historial` (Historial Operativo) disponible y filtrando por rol. *(Capturas pendientes en 16.4).*
- [x] Vista `/dashboard` (Supervisión de equipo, solo administrador) disponible. *(Capturas pendientes en 16.4).*
- [x] Vista `/campanas` (Piloto Visual de Campaña multi-layout + Libro de Marca PDF) genera propuesta y guarda de forma transaccional con `POST /api/campaigns/pilot-commit`. *(Capturas pendientes en 16.4).*
- [x] Sitio servido sobre HTTPS sin exponer credenciales en el navegador. *(Capturas pendientes en 16.4).*

### 16.4 Evidencia visual de demostración
Las capturas de cada punto de la sección 16.3 corresponden a la evidencia visual de la demostración de la entrega. Los workflows de n8n no forman parte de esta evidencia, porque son diseños visuales sin instancia Cloud activa.

---

## 17. Limitaciones y riesgos

- **Suspensión por inactividad (Cold Start en Render Free):** Tras ~15 minutos sin tráfico, la primera petición puede tardar entre 20 y 50 segundos en despertar el servidor. *Mitigación:* informar en la documentación y, para operación comercial, pasar a plan Starter.
- **Cuotas de APIs externas (DeepSeek/Gemini y Tavily):** Límites de tasa o créditos agotados devuelven errores controlados (`503`/`504`) que la interfaz muestra de forma transparente sin inventar datos.
- **Recuperación de contraseña sin SMTP:** La ruta `/recuperar-contrasena` opera en modo asistido/demostración hasta configurar un servicio SMTP transaccional (ej. Resend/Postmark).
- **Límite de almacenamiento Free en Supabase (500 MB):** Suficiente para el MVP y evaluación; requiere monitoreo al crecer el volumen de ejecuciones GEO.

---

## 18. Conclusiones

La arquitectura de **ÓRBITA** permite desplegar cada capa en un servicio especializado gratuito y escalable (Vercel + Render + Supabase PostgreSQL; n8n como diseño visual) manteniendo una separación estricta entre interfaz, lógica de negocio, datos y proveedores de IA. Con las 15 suites de pruebas (`69/69`), la revocación real de JWT, el control RBAC por organización y la alineación con la Ley N.° 8968 verificados localmente, el proyecto queda publicado en las URLs de la sección 1 (Vercel y Render), con la evidencia visual pendiente de adjuntar en la sección 16.4.
