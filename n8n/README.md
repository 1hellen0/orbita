# Workflows de n8n — Órbita

Esta carpeta contiene los **3 workflows en formato JSON** exigidos por el proyecto final. Son **diseños visuales / arquitectónicos** que describen cómo se conectarían a los endpoints del backend Express de Órbita. **No hay una instancia de n8n Cloud activa**: los flujos no se ejecutan en vivo en este proyecto. Los **10 agentes de IA sí se ejecutan en vivo** desde el backend de Órbita (`POST /api/agents/*`). Ningún archivo incluye contraseñas, tokens JWT, API keys ni URLs privadas reales.

---

## Variables de entorno requeridas en n8n

Configura estas variables en el entorno de n8n (nunca dentro de los archivos `.json`):

| Variable | Descripción |
| :--- | :--- |
| `ORB_API_URL` | URL base pública del backend Express de Órbita (sin barra final, p. ej. `https://tu-backend.onrender.com`). |
| `ORB_N8N_EMAIL` | Correo de un usuario de servicio con rol `administrador` o `analista` para WF-01 y WF-02. |
| `ORB_N8N_PASSWORD` | Contraseña del usuario de servicio (almacenada de forma segura en n8n). |

---

## Resumen de los 3 workflows

### 1. `wf-01-observatorio-geo-programado.json`
- **Problema de negocio:** mantener un monitoreo periódico y trazable de cómo aparece la marca y sus competidores en respuestas de IA sin depender de ejecuciones manuales.
- **Disparadores:** `Schedule Trigger` (diario a las 08:00) y `Manual Trigger`.
- **Flujo de endpoints:**
  1. `POST {{$env.ORB_API_URL}}/api/auth/login`
  2. `GET {{$env.ORB_API_URL}}/api/geo/queries`
  3. Filtra consultas con `activa === true`
  4. `POST {{$env.ORB_API_URL}}/api/agents/geo-observer` (`{ consulta_id }`)
  5. `POST {{$env.ORB_API_URL}}/api/agents/mentions-evidence` (`{ respuesta_id }`)
- **Manejo de errores:** cada nodo HTTP usa `continueErrorOutput` dirigido a `Registrar Error Saneado`, evitando exponer credenciales o detener silenciosamente la ejecución.

### 2. `wf-02-monitoreo-campanas-alertas.json`
- **Problema de negocio:** detectar a tiempo desviaciones en campañas activas y revisar sus alertas asociadas cada 12 horas.
- **Disparadores:** `Schedule Trigger` (cada 12 horas) y `Manual Trigger`.
- **Flujo de endpoints:**
  1. `POST {{$env.ORB_API_URL}}/api/auth/login`
  2. `GET {{$env.ORB_API_URL}}/api/campaigns`
  3. Filtra campañas con `estado === 'activa'`
  4. `POST {{$env.ORB_API_URL}}/api/agents/campaign-monitor` (`{ campana_id }`)
  5. `GET {{$env.ORB_API_URL}}/api/campaigns/{{id}}/alerts`
- **Manejo de errores:** `continueErrorOutput` en todos los nodos HTTP hacia `Registrar Error Saneado`.

### 3. `wf-03-eliminacion-datos-ley8968.json`
- **Problema de negocio:** ofrecer un flujo trazable y automatizado de solicitud de baja y anonimización de datos personales alineado con la Ley N.° 8968 de Costa Rica.
- **Disparador:** `Webhook` (`POST /orbita-deletion-request`, `responseMode: "responseNode"`).
- **Flujo de endpoints:**
  1. Valida que el cuerpo contenga `correo`, `password` y `motivo` (si faltan, responde `400`).
  2. `POST {{$env.ORB_API_URL}}/api/auth/login` para confirmar identidad del titular.
  3. `POST {{$env.ORB_API_URL}}/api/governance/deletion-requests` para registrar la solicitud, anonimizar `usuarios` y desactivar membresías.
  4. `Respond to Webhook` devolviendo `200 OK` con el identificador de solicitud, o `401` saneado si falla la verificación.

---

## Cómo importar los workflows en n8n Cloud (o self-hosted)

1. Inicia sesión en tu instancia de **n8n Cloud** (o n8n local/self-hosted).
2. Configura las variables `ORB_API_URL`, `ORB_N8N_EMAIL` y `ORB_N8N_PASSWORD` en *Settings → Variables / Environment*.
3. Crea un workflow nuevo → menú superior derecho (`...`) → **Import from File...** y selecciona cada archivo `.json` de esta carpeta (`wf-01`, `wf-02`, `wf-03`).
4. Ejecuta una prueba manual con **Test workflow** antes de cambiar el interruptor a **Active**.
