# Diccionario de Datos — Órbita

- **Única fuente de diseño:** `database/diagram/orbita.dbml`
- **Estado del modelo (4 de diciembre de 2026):** Diseñado en DBML y **aplicado y validado en el entorno de desarrollo `orbita dev`** (proyecto principal de producción no modificado). Las 152 columnas coinciden con el DBML en nombre, tipo, nulabilidad y valor predeterminado; claves primarias, claves foráneas, índices únicos y `chk_informes_fuente_por_tipo` están presentes y validados. En `orbita dev`, la Data API de Supabase está desactivada, RLS está deshabilitado sin políticas en las 18 tablas, los privilegios actuales y predeterminados de tabla para `anon` y `authenticated` fueron revocados (cero permisos) y `service_role` se mantiene como credencial privilegiada exclusivamente del lado servidor. La aplicación, el backend Express, el frontend, la autenticación propia (`bcrypt`/JWT) y las pruebas siguen pendientes.
- **Resumen del esquema:** 12 enums, 26 tablas y 59 relaciones (`Ref:`). *(v1 —18 tablas— aplicada en `orbita dev` el 04/12/2026; v2 —8 tablas nuevas, 5 enums nuevos, `campanas.marca_id`, índices, triggers y `ON DELETE SET NULL`— preparada en `supabase/migrations/20261205000000_campaign_geo_governance_v2.sql`, pendiente de aplicar.)*
- **Convenciones:**
  - **Nulable:** `NO` cuando el campo tiene `[not null]` o `[pk]`; `SÍ` cuando no lo declara.
  - **Acciones `ON DELETE` / `ON UPDATE`:** no especificadas en el DBML (*por confirmar*).
  - Cualquier regla de negocio o estructura interna no deducible del DBML se indica explícitamente como **por confirmar**.

---

## 1. Tipos enumerados (`Enum`)

| Enum | Valores permitidos | Uso en tablas | Propósito deducible del esquema |
| :--- | :--- | :--- | :--- |
| `rol_organizacion` | `administrador`, `analista`, `cliente`, `auditor` | `miembros_organizacion.rol` | Clasifica el rol de un usuario dentro de una organización (`cliente` y `auditor` agregados en v2). |
| `estado_campana` | `borrador`, `planificacion`, `activa`, `pausada`, `completada`, `cancelada` | `campanas.estado` | Indica el estado del ciclo de vida de una campaña. Transiciones permitidas: por confirmar. |
| `frecuencia_busqueda` | `bajo_demanda`, `diaria`, `semanal`, `mensual` | `busquedas_competencia.frecuencia` | Define la periodicidad de una búsqueda de competencia. |
| `estado_busqueda` | `pendiente`, `en_proceso`, `completada`, `error`, `pausada` | `busquedas_competencia.estado` | Indica el estado de ejecución de una búsqueda de competencia. |
| `rol_mensaje` | `usuario`, `asistente` | `mensajes_chat.rol` | Distingue si un mensaje de chat proviene del usuario o del asistente. |
| `estado_alerta` | `pendiente`, `vista`, `resuelta` | `alertas.estado` | Indica el estado de atención de una alerta. |
| `tipo_informe` | `campana`, `competencia`, `analisis_chat` | `informes.tipo` | Clasifica el tipo de informe generado. |
| `prominencia_mencion` | `recomendada`, `comparada`, `secundaria`, `ausente` | `menciones_geo.prominencia` | Clasifica la prominencia de una marca o competidor en una respuesta GEO (v2). |
| `tono_mencion` | `positivo`, `neutral`, `negativo`, `mixto` | `menciones_geo.tono` | Clasifica el tono detectado en una mención GEO (v2). |
| `estado_ejecucion_ia` | `pendiente`, `completada`, `error`, `timeout` | `ejecuciones_ia.estado` | Indica el estado de ejecución de una llamada a proveedor/agente de IA (v2). |
| `tipo_solicitud_datos` | `acceso`, `rectificacion`, `eliminacion`, `anonimizacion` | `solicitudes_eliminacion.tipo` | Clasifica el tipo de solicitud sobre datos personales (Ley N.° 8968, v2). |
| `estado_solicitud_datos` | `pendiente`, `en_revision`, `completada`, `rechazada` | `solicitudes_eliminacion.estado` | Indica el estado de atención de una solicitud de datos personales (v2). |

---

## 2. Tablas

### 2.1 `organizaciones`
**Propósito:** Almacena los espacios u organizaciones registradas en el sistema.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la organización. |
| `nombre` | `varchar(150)` | NO | — | — | Nombre de la organización. |
| `sector` | `varchar(100)` | SÍ | — | — | Sector económico o industria (catálogo por confirmar). |
| `pais` | `varchar(100)` | SÍ | — | — | País de la organización (formato por confirmar). |
| `zona_horaria` | `varchar(60)` | NO | `'America/Costa_Rica'` | — | Zona horaria de referencia de la organización. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.2 `usuarios`
**Propósito:** Almacena las cuentas de usuarios del sistema y sus credenciales de autenticación.
**Clave primaria:** `id`
**Índices adicionales:** Restricción `unique` en `correo`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del usuario. |
| `nombre` | `varchar(150)` | NO | — | — | Nombre del usuario. |
| `correo` | `varchar(255)` | NO | — | UNIQUE | Correo electrónico único del usuario. |
| `password_hash` | `varchar(255)` | NO | — | — | Hash de la contraseña del usuario. |
| `activo` | `boolean` | NO | `true` | — | Indica si la cuenta está activa. |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |
| `actualizado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de última actualización (mecanismo de actualización automática por confirmar). |

---

### 2.3 `miembros_organizacion`
**Propósito:** Relaciona usuarios con organizaciones y define su rol y estado de membresía.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, usuario_id)`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la membresía. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, UNIQUE (compuesto) | Organización a la que pertenece el usuario. |
| `usuario_id` | `uuid` | NO | — | FK → `usuarios.id`, UNIQUE (compuesto) | Usuario miembro de la organización. |
| `rol` | `rol_organizacion` | NO | `'analista'` | — | Rol asignado dentro de la organización. |
| `activo` | `boolean` | NO | `true` | — | Indica si la membresía está activa. |
| `agregado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora en que se agregó al usuario. |

---

### 2.4 `campanas`
**Propósito:** Almacena las campañas de marketing asociadas a una organización.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` para habilitar referencias compuestas que eviten cruces entre organizaciones.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la campaña. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria de la campaña. |
| `marca_id` | `uuid` | SÍ | — | FK compuesta → `marcas.(organizacion_id, id)` (opcional) | Marca propia asociada a la campaña dentro de la misma organización (v2). |
| `creada_por` | `uuid` | NO | — | FK → `usuarios.id` | Usuario que creó la campaña. |
| `nombre` | `varchar(180)` | NO | — | — | Nombre de la campaña. |
| `descripcion` | `text` | SÍ | — | — | Descripción general de la campaña. |
| `objetivo` | `text` | SÍ | — | — | Objetivo de la campaña. |
| `publico_objetivo` | `text` | SÍ | — | — | Descripción del público objetivo. |
| `estado` | `estado_campana` | NO | `'borrador'` | — | Estado actual de la campaña. |
| `fecha_lanzamiento_aproximada` | `timestamptz` | SÍ | — | — | Fecha y hora estimada de lanzamiento. |
| `fecha_lanzamiento_real` | `timestamptz` | SÍ | — | — | Fecha y hora real de lanzamiento. |
| `presupuesto` | `numeric(12,2)` | SÍ | — | — | Presupuesto asignado a la campaña. |
| `moneda` | `char(3)` | SÍ | — | — | Código de moneda de 3 caracteres (estándar ISO 4217 por confirmar). |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |
| `actualizada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de última actualización (mecanismo por confirmar). |

---

### 2.5 `canales_campana`
**Propósito:** Registra los canales asociados a cada campaña.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(campana_id, canal)`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del registro de canal. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)`, UNIQUE (compuesto) | Campaña a la que pertenece el canal. |
| `canal` | `varchar(80)` | NO | — | UNIQUE (compuesto) | Nombre del canal de marketing (catálogo permitido por confirmar). |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.6 `tareas_campana`
**Propósito:** Almacena las tareas asociadas a una campaña y su estado de cumplimiento.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la tarea. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)` | Campaña a la que pertenece la tarea. |
| `asignada_a` | `uuid` | SÍ | — | FK → `usuarios.id` (opcional) | Usuario asignado a la tarea, si aplica. |
| `titulo` | `varchar(180)` | NO | — | — | Título de la tarea. |
| `descripcion` | `text` | SÍ | — | — | Detalle de la tarea. |
| `completada` | `boolean` | NO | `false` | — | Indica si la tarea fue completada. |
| `fecha_limite` | `timestamptz` | SÍ | — | — | Fecha y hora límite de la tarea. |
| `completada_en` | `timestamptz` | SÍ | — | — | Fecha y hora en que se marcó como completada. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.7 `analisis_campana`
**Propósito:** Guarda análisis y recomendaciones generadas sobre una campaña en un periodo determinado.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del análisis. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)` | Campaña analizada. |
| `tipo` | `varchar(40)` | NO | — | — | Nota del DBML: `Ejemplos: previo_lanzamiento, resultados, contingencia`. Lista cerrada por confirmar. |
| `periodo_inicio` | `date` | SÍ | — | — | Fecha de inicio del periodo analizado. |
| `periodo_fin` | `date` | SÍ | — | — | Fecha de fin del periodo analizado. |
| `resumen` | `text` | SÍ | — | — | Resumen del análisis. |
| `recomendaciones` | `jsonb` | SÍ | — | — | Recomendaciones estructuradas en JSON (esquema interno por confirmar). |
| `creado_por` | `uuid` | SÍ | — | FK → `usuarios.id` (opcional) | Usuario que registró o solicitó el análisis, si aplica. |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.8 `metricas_campana`
**Propósito:** Registra mediciones numéricas de desempeño de una campaña.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la métrica. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)` | Campaña a la que corresponde la métrica. |
| `canal` | `varchar(80)` | SÍ | — | — | Canal asociado a la medición (catálogo por confirmar). |
| `nombre_metrica` | `varchar(100)` | NO | — | — | Nota del DBML: `Ejemplos: alcance, interacciones, clics, conversiones`. Catálogo exacto por confirmar. |
| `valor` | `numeric(16,4)` | NO | — | — | Valor numérico observado. |
| `unidad` | `varchar(40)` | SÍ | — | — | Unidad de medida del valor (catálogo por confirmar). |
| `periodo_inicio` | `date` | SÍ | — | — | Fecha de inicio del periodo medido. |
| `periodo_fin` | `date` | SÍ | — | — | Fecha de fin del periodo medido. |
| `fuente` | `varchar(180)` | SÍ | — | — | Origen o fuente del dato registrado. |
| `observada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de observación o registro de la métrica. |

---

### 2.9 `competidores`
**Propósito:** Almacena los competidores registrados por una organización para monitoreo.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` para habilitar referencias compuestas por organización.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del competidor. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria. |
| `nombre` | `varchar(180)` | NO | — | — | Nombre del competidor. |
| `sitio_web` | `varchar(500)` | SÍ | — | — | URL del sitio web del competidor. |
| `sector` | `varchar(100)` | SÍ | — | — | Sector del competidor (catálogo por confirmar). |
| `activo` | `boolean` | NO | `true` | — | Indica si el competidor está activo para seguimiento. |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.10 `busquedas_competencia`
**Propósito:** Registra consultas de investigación de competencia, su programación y estado de ejecución.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` para habilitar referencias compuestas por organización.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la búsqueda. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria. |
| `solicitada_por` | `uuid` | SÍ | — | FK → `usuarios.id` (opcional) | Usuario que solicitó la búsqueda, si aplica. |
| `consulta` | `text` | NO | — | — | Texto de la consulta de investigación. |
| `sector` | `varchar(100)` | SÍ | — | — | Sector objetivo de la búsqueda. |
| `mercado` | `varchar(100)` | SÍ | — | — | Mercado o región objetivo de la búsqueda (formato por confirmar). |
| `periodo_inicio` | `date` | SÍ | — | — | Fecha de inicio del periodo consultado. |
| `periodo_fin` | `date` | SÍ | — | — | Fecha de fin del periodo consultado. |
| `frecuencia` | `frecuencia_busqueda` | NO | `'bajo_demanda'` | — | Periodicidad configurada para la búsqueda. |
| `estado` | `estado_busqueda` | NO | `'pendiente'` | — | Estado actual de la búsqueda. |
| `ultima_busqueda_en` | `timestamptz` | SÍ | — | — | Fecha y hora de la última ejecución realizada. |
| `proxima_busqueda_en` | `timestamptz` | SÍ | — | — | Fecha y hora programada para la siguiente ejecución. |
| `activa` | `boolean` | NO | `true` | — | Indica si la búsqueda está activa. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.11 `competidores_busqueda`
**Propósito:** Tabla puente que resuelve la relación muchos a muchos (N:M) entre `busquedas_competencia` y `competidores`, imponiendo que ambos registros pertenezcan a la misma organización mediante `organizacion_id`.
**Clave primaria:** Compuesta `(busqueda_id, competidor_id)`.
**Índices adicionales:** Ninguno adicional a la PK compuesta.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `busquedas_competencia.(organizacion_id, id)`, FK compuesta → `competidores.(organizacion_id, id)` | Organización común exigida para impedir enlaces entre organizaciones distintas. |
| `busqueda_id` | `uuid` | NO | — | PK (compuesta), FK compuesta → `busquedas_competencia.(organizacion_id, id)` | Búsqueda de competencia asociada. |
| `competidor_id` | `uuid` | NO | — | PK (compuesta), FK compuesta → `competidores.(organizacion_id, id)` | Competidor incluido en la búsqueda. |

---

### 2.12 `hallazgos_competencia`
**Propósito:** Almacena cada hallazgo recuperado en una búsqueda de competencia, separando lo observado, su fuente y la interpretación de IA.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del hallazgo. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `busquedas_competencia.(organizacion_id, id)`, FK compuesta → `competidores.(organizacion_id, id)` (opcional) | Organización propietaria. |
| `busqueda_id` | `uuid` | NO | — | FK compuesta → `busquedas_competencia.(organizacion_id, id)` | Búsqueda que originó el hallazgo. |
| `competidor_id` | `uuid` | SÍ | — | FK compuesta → `competidores.(organizacion_id, id)` (opcional) | Competidor al que corresponde el hallazgo, si se identificó. |
| `titulo` | `varchar(250)` | SÍ | — | — | Título del hallazgo o pieza observada. |
| `canal` | `varchar(80)` | SÍ | — | — | Canal donde se observó el hallazgo. |
| `resumen_observado` | `text` | NO | — | — | Descripción de la evidencia observada. |
| `interpretacion_ia` | `text` | SÍ | — | — | Interpretación generada por IA sobre el hallazgo. |
| `url_fuente` | `varchar(1000)` | NO | — | — | URL de la fuente pública que respalda el hallazgo. |
| `publicada_en` | `timestamptz` | SÍ | — | — | Fecha y hora de publicación de la fuente, si está disponible. |
| `consultada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora en que se consultó y registró el hallazgo. |

---

### 2.13 `conversaciones`
**Propósito:** Agrupa los hilos de conversación del chat iniciados por un usuario dentro de una organización.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` para habilitar referencias compuestas por organización.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la conversación. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria. |
| `usuario_id` | `uuid` | NO | — | FK → `usuarios.id` | Usuario propietario de la conversación. |
| `titulo` | `varchar(180)` | SÍ | — | — | Título descriptivo del hilo de conversación. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |
| `actualizada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de última actividad (mecanismo por confirmar). |

---

### 2.14 `mensajes_chat`
**Propósito:** Almacena cada mensaje perteneciente a una conversación del chat y el contexto utilizado.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del mensaje. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `conversaciones.(organizacion_id, id)` | Organización propietaria. |
| `conversacion_id` | `uuid` | NO | — | FK compuesta → `conversaciones.(organizacion_id, id)` | Conversación a la que pertenece el mensaje. |
| `rol` | `rol_mensaje` | NO | — | — | Indica si el emisor es `usuario` o `asistente`. |
| `contenido` | `text` | NO | — | — | Texto del mensaje. |
| `contexto_utilizado` | `jsonb` | SÍ | — | — | Referencia en JSON del contexto o datos utilizados para responder (esquema interno por confirmar). |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del mensaje. |

---

### 2.15 `alertas`
**Propósito:** Registra alertas y recordatorios programados asociados a una campaña.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(campana_id, tipo, programada_para)`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la alerta. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)`, UNIQUE (compuesto) | Campaña relacionada con la alerta. |
| `asignada_a` | `uuid` | SÍ | — | FK → `usuarios.id` (opcional) | Usuario destinatario de la alerta, si aplica. |
| `tipo` | `varchar(60)` | NO | — | UNIQUE (compuesto) | Nota del DBML: `Ejemplo: lanzamiento_proximo_incompleto`. Catálogo completo por confirmar. |
| `mensaje` | `text` | NO | — | — | Texto descriptivo de la alerta. |
| `estado` | `estado_alerta` | NO | `'pendiente'` | — | Estado de atención de la alerta. |
| `programada_para` | `timestamptz` | NO | — | UNIQUE (compuesto) | Fecha y hora para la cual está programada la alerta. |
| `vista_en` | `timestamptz` | SÍ | — | — | Fecha y hora en que fue vista. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.16 `informes`
**Propósito:** Almacena los metadatos y la ruta de almacenamiento de los informes generados.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.
**Restricción `CHECK` (`chk_informes_fuente_por_tipo`):** garantiza correspondencia exclusiva entre `tipo` y la fuente asociada:
- `tipo = 'campana'`: `campana_id IS NOT NULL`, `busqueda_competencia_id IS NULL`, `conversacion_id IS NULL`.
- `tipo = 'competencia'`: `busqueda_competencia_id IS NOT NULL`, `campana_id IS NULL`, `conversacion_id IS NULL`.
- `tipo = 'analisis_chat'`: `conversacion_id IS NOT NULL`, `campana_id IS NULL`, `busqueda_competencia_id IS NULL`.

*(Esta regla también deberá validarse en el backend antes de escribir en la base de datos.)*

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del informe. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` (opcional), FK compuesta → `busquedas_competencia.(organizacion_id, id)` (opcional), FK compuesta → `conversaciones.(organizacion_id, id)` (opcional) | Organización propietaria. |
| `creado_por` | `uuid` | NO | — | FK → `usuarios.id` | Usuario que generó el informe. |
| `campana_id` | `uuid` | SÍ | — | FK compuesta → `campanas.(organizacion_id, id)` (opcional), `CHECK` (`chk_informes_fuente_por_tipo`) | Campaña asociada al informe; obligatoria cuando `tipo = 'campana'` y nula en los demás tipos. |
| `busqueda_competencia_id` | `uuid` | SÍ | — | FK compuesta → `busquedas_competencia.(organizacion_id, id)` (opcional), `CHECK` (`chk_informes_fuente_por_tipo`) | Búsqueda de competencia asociada al informe; obligatoria cuando `tipo = 'competencia'` y nula en los demás tipos. |
| `conversacion_id` | `uuid` | SÍ | — | FK compuesta → `conversaciones.(organizacion_id, id)` (opcional), `CHECK` (`chk_informes_fuente_por_tipo`) | Conversación asociada al informe; obligatoria cuando `tipo = 'analisis_chat'` y nula en los demás tipos (validada por `chk_informes_fuente_por_tipo` y en el backend). |
| `tipo` | `tipo_informe` | NO | — | — | Tipo de informe (`campana`, `competencia` o `analisis_chat`). |
| `titulo` | `varchar(200)` | NO | — | — | Título del informe. |
| `ruta_storage` | `varchar(1000)` | NO | — | — | Nota del DBML: `Ruta del PDF en almacenamiento privado; proveedor por definir`. |
| `formato` | `varchar(10)` | NO | `'pdf'` | — | Formato del archivo generado (otros formatos permitidos por confirmar). |
| `generado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de generación del informe. |

---

### 2.17 `aceptaciones_documentos`
**Propósito:** Registra qué usuario aceptó qué documento legal y versión, cuándo lo hizo y, si está disponible, la organización relacionada.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.
**Nota del DBML:** No sustituye los controles de autorización del backend; plazo de conservación pendiente de definición.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del registro de aceptación. |
| `usuario_id` | `uuid` | NO | — | FK → `usuarios.id` | Usuario que aceptó el documento. |
| `organizacion_id` | `uuid` | SÍ | — | FK → `organizaciones.id` (opcional) | Organización relacionada con la aceptación, si está disponible. |
| `tipo_documento` | `varchar(60)` | NO | — | — | Nota del DBML: `Ejemplos: terminos_condiciones, politica_privacidad`. Catálogo completo por confirmar. |
| `version_documento` | `varchar(40)` | NO | — | — | Identificador de la versión aceptada del documento. |
| `aceptado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora en que se registró la aceptación. |

---

### 2.18 `eventos_auditoria`
**Propósito:** Registra acciones relevantes de seguridad y gestión dentro de una organización.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno definido en el DBML.
**Nota del DBML:** No guardar contraseñas, tokens ni el contenido completo de mensajes. No sustituye los controles de autorización del backend; plazo de conservación pendiente de definición.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único del evento de auditoría. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización asociada al evento. |
| `usuario_id` | `uuid` | SÍ | — | FK → `usuarios.id` (opcional) | Usuario que ejecutó la acción, si aplica. |
| `accion` | `varchar(100)` | NO | — | — | Acción de seguridad o gestión registrada (catálogo por confirmar). |
| `entidad` | `varchar(100)` | NO | — | — | Nombre de la entidad afectada (catálogo por confirmar). |
| `entidad_id` | `uuid` | SÍ | — | — | Identificador del registro afectado, si aplica (referencia polimórfica sin FK). |
| `resultado` | `varchar(40)` | NO | — | — | Resultado de la acción (catálogo permitido por confirmar). |
| `creado_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de registro del evento. |

---

### 2.19 `marcas` *(v2)*
**Propósito:** Almacena las marcas propias gestionadas dentro de una organización.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` (`uq_marcas_org_id`).

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la marca. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, UNIQUE (compuesto) | Organización propietaria. |
| `nombre` | `varchar(180)` | NO | — | — | Nombre de la marca. |
| `dominio` | `varchar(500)` | SÍ | — | — | Dominio web principal de la marca. |
| `sector` | `varchar(100)` | SÍ | — | — | Sector o industria de la marca. |
| `activo` | `boolean` | NO | `true` | — | Indica si la marca está activa. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.20 `metas_campana` *(v2)*
**Propósito:** Define metas numéricas de KPI y umbrales de desviación separados de las métricas observadas.
**Clave primaria:** `id`
**Índices adicionales:** Ninguno adicional a la PK.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la meta. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, FK compuesta → `campanas.(organizacion_id, id)` | Organización propietaria. |
| `campana_id` | `uuid` | NO | — | FK compuesta → `campanas.(organizacion_id, id)` | Campaña a la que pertenece la meta. |
| `nombre_metrica` | `varchar(100)` | NO | — | — | Nombre del KPI objetivo (coherente con `metricas_campana.nombre_metrica`). |
| `valor_objetivo` | `numeric(16,4)` | NO | — | — | Valor meta esperado para el KPI. |
| `umbral_desviacion_pct` | `numeric(5,2)` | SÍ | — | — | Porcentaje de desviación permitido antes de disparar alerta. |
| `unidad` | `varchar(40)` | SÍ | — | — | Unidad de medida del objetivo. |
| `periodo_inicio` | `date` | SÍ | — | — | Inicio del periodo de evaluación. |
| `periodo_fin` | `date` | SÍ | — | — | Fin del periodo de evaluación. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.21 `consultas_geo` *(v2)*
**Propósito:** Biblioteca de consultas/prompts aprobados para el Observatorio GEO.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` (`uq_consultas_geo_org_id`).

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la consulta GEO. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, UNIQUE (compuesto) | Organización propietaria. |
| `marca_id` | `uuid` | SÍ | — | FK compuesta → `marcas.(organizacion_id, id)` (opcional) | Marca asociada a la consulta, si aplica. |
| `creada_por` | `uuid` | SÍ | — | FK → `usuarios.id` (`ON DELETE SET NULL`) | Usuario que creó la consulta. |
| `texto` | `text` | NO | — | — | Texto del prompt o consulta GEO. |
| `etiquetas` | `jsonb` | SÍ | — | — | Etiquetas de clasificación en formato JSON. |
| `frecuencia` | `frecuencia_busqueda` | NO | `'bajo_demanda'` | — | Periodicidad de ejecución. |
| `activa` | `boolean` | NO | `true` | — | Indica si la consulta está activa. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de creación del registro. |

---

### 2.22 `ejecuciones_ia` *(v2)*
**Propósito:** Registra cada ejecución de agentes y llamadas a proveedores de IA con parámetros, estado, errores saneados y métricas de consumo.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` (`uq_ejecuciones_ia_org_id`) e índice `idx_ejecuciones_ia_org_agente_creada (organizacion_id, agente, creada_en)`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la ejecución. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, UNIQUE (compuesto) | Organización propietaria. |
| `usuario_id` | `uuid` | SÍ | — | FK → `usuarios.id` (`ON DELETE SET NULL`) | Usuario que disparó la ejecución, si aplica. |
| `agente` | `varchar(80)` | NO | — | — | Identificador o nombre del agente ejecutado. |
| `proveedor` | `varchar(80)` | NO | — | — | Proveedor de IA consultado. |
| `modelo` | `varchar(120)` | NO | — | — | Nombre del modelo utilizado. |
| `parametros_json` | `jsonb` | SÍ | — | — | Parámetros de inferencia saneados (sin secretos). |
| `estado` | `estado_ejecucion_ia` | NO | `'pendiente'` | — | Estado final de la ejecución. |
| `error_saneado` | `text` | SÍ | — | — | Mensaje de error saneado en caso de fallo/timeout. |
| `tokens_entrada` | `int` | SÍ | — | — | Tokens de entrada reportados por el proveedor. |
| `tokens_salida` | `int` | SÍ | — | — | Tokens de salida reportados por el proveedor. |
| `latencia_ms` | `int` | SÍ | — | — | Tiempo de respuesta en milisegundos. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de registro de la ejecución. |

---

### 2.23 `respuestas_geo` *(v2)*
**Propósito:** Conserva la respuesta original cruda del modelo ante una consulta GEO, separada de las interpretaciones posteriores.
**Clave primaria:** `id`
**Índices adicionales:** Índice único compuesto `(organizacion_id, id)` (`uq_respuestas_geo_org_id`) e índice `idx_respuestas_geo_consulta_creada (consulta_id, creada_en)`.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la respuesta. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id`, UNIQUE (compuesto) | Organización propietaria. |
| `consulta_id` | `uuid` | NO | — | FK compuesta → `consultas_geo.(organizacion_id, id)` | Consulta GEO ejecutada. |
| `ejecucion_id` | `uuid` | NO | — | FK compuesta → `ejecuciones_ia.(organizacion_id, id)` | Ejecución de IA que produjo la respuesta. |
| `respuesta_cruda` | `text` | NO | — | — | Texto original devuelto por el proveedor de IA. |
| `metadatos_modelo` | `jsonb` | SÍ | — | — | Metadatos adicionales devueltos por el proveedor. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de captura de la respuesta. |

---

### 2.24 `menciones_geo` *(v2)*
**Propósito:** Almacena menciones estructuradas de marcas propias o competidores extraídas de una respuesta GEO (soporte del Mapa de Ecos).
**Clave primaria:** `id`
**Índices adicionales:** Ninguno adicional a la PK.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la mención. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria. |
| `respuesta_id` | `uuid` | NO | — | FK compuesta → `respuestas_geo.(organizacion_id, id)` | Respuesta GEO analizada. |
| `es_marca_propia` | `boolean` | NO | `false` | — | Indica si la mención corresponde a una marca propia o a un competidor. |
| `marca_id` | `uuid` | SÍ | — | FK compuesta → `marcas.(organizacion_id, id)` (opcional) | Marca propia mencionada, si aplica. |
| `competidor_id` | `uuid` | SÍ | — | FK compuesta → `competidores.(organizacion_id, id)` (opcional) | Competidor mencionado, si aplica. |
| `prominencia` | `prominencia_mencion` | NO | — | — | Nivel de prominencia de la mención. |
| `tono` | `tono_mencion` | NO | — | — | Tono detectado en la mención. |
| `fragmento_evidencia` | `text` | SÍ | — | — | Fragmento textual de `respuesta_cruda` que respalda la mención. |
| `confianza` | `numeric(4,3)` | SÍ | — | — | Nivel de confianza estimado (rango 0.000 a 1.000). |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de extracción. |

---

### 2.25 `fuentes_citadas_geo` *(v2)*
**Propósito:** Registra las URLs y fuentes citadas en una respuesta GEO, o marca explícitamente la ausencia de fuentes (`sin_fuente = true`).
**Clave primaria:** `id`
**Índices adicionales:** Ninguno adicional a la PK.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la fuente citada. |
| `organizacion_id` | `uuid` | NO | — | FK → `organizaciones.id` | Organización propietaria. |
| `respuesta_id` | `uuid` | NO | — | FK compuesta → `respuestas_geo.(organizacion_id, id)` | Respuesta GEO en la que apareció la cita. |
| `url_fuente` | `varchar(1000)` | SÍ | — | — | URL citada por el modelo (nula si `sin_fuente = true`). |
| `dominio` | `varchar(255)` | SÍ | — | — | Dominio extraído de la URL. |
| `titulo` | `varchar(250)` | SÍ | — | — | Título o etiqueta de la fuente citada. |
| `sin_fuente` | `boolean` | NO | `false` | — | Marca explícita cuando la respuesta no citó fuentes. |
| `creada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de registro. |

---

### 2.26 `solicitudes_eliminacion` *(v2)*
**Propósito:** Registra solicitudes de acceso, rectificación, eliminación o anonimización de datos personales (Ley N.° 8968).
**Clave primaria:** `id`
**Índices adicionales:** Ninguno adicional a la PK.

| Campo | Tipo | Nulable | Predeterminado | Clave / Restricción | Descripción / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK | Identificador único de la solicitud. |
| `usuario_id` | `uuid` | NO | — | FK → `usuarios.id` | Usuario titular que presenta la solicitud. |
| `organizacion_id` | `uuid` | SÍ | — | FK → `organizaciones.id` (opcional) | Organización relacionada, si aplica. |
| `tipo` | `tipo_solicitud_datos` | NO | — | — | Tipo de derecho ejercido (`acceso`, `rectificacion`, `eliminacion`, `anonimizacion`). |
| `estado` | `estado_solicitud_datos` | NO | `'pendiente'` | — | Estado del trámite. |
| `motivo` | `text` | SÍ | — | — | Motivo o detalle indicado por el usuario. |
| `solicitada_en` | `timestamptz` | NO | `now()` | — | Fecha y hora de solicitud. |
| `procesada_en` | `timestamptz` | SÍ | — | — | Fecha y hora de resolución. |
| `observacion` | `text` | SÍ | — | — | Notas internas de resolución. |

---

## 3. Relaciones del modelo (`Ref:`)

Todas las relaciones definidas en el DBML son de cardinalidad **muchos a uno (N:1)** desde la tabla hija hacia la tabla padre (la relación N:M entre `busquedas_competencia` y `competidores` se resuelve mediante la tabla puente `competidores_busqueda`). Las relaciones cuya columna FK es nulable se indican como **opcionales**.

| # | Tabla origen (FK) | Tabla destino (PK) | Cardinalidad | Opcionalidad (según nulabilidad) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `miembros_organizacion.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 2 | `miembros_organizacion.usuario_id` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 3 | `campanas.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 4 | `campanas.creada_por` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 5 | `canales_campana.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 6 | `canales_campana.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 7 | `tareas_campana.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 8 | `tareas_campana.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 9 | `tareas_campana.asignada_a` | `usuarios.id` | N:1 | Opcional (nullable) |
| 10 | `analisis_campana.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 11 | `analisis_campana.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 12 | `analisis_campana.creado_por` | `usuarios.id` | N:1 | Opcional (nullable) |
| 13 | `metricas_campana.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 14 | `metricas_campana.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 15 | `competidores.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 16 | `busquedas_competencia.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 17 | `busquedas_competencia.solicitada_por` | `usuarios.id` | N:1 | Opcional (nullable) |
| 18 | `competidores_busqueda.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 19 | `competidores_busqueda.(organizacion_id, busqueda_id)` | `busquedas_competencia.(organizacion_id, id)` | N:1 (compuesta, parte de N:M) | Obligatoria (`not null`) |
| 20 | `competidores_busqueda.(organizacion_id, competidor_id)` | `competidores.(organizacion_id, id)` | N:1 (compuesta, parte de N:M) | Obligatoria (`not null`) |
| 21 | `hallazgos_competencia.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 22 | `hallazgos_competencia.(organizacion_id, busqueda_id)` | `busquedas_competencia.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 23 | `hallazgos_competencia.(organizacion_id, competidor_id)` | `competidores.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`competidor_id` nullable) |
| 24 | `conversaciones.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 25 | `conversaciones.usuario_id` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 26 | `mensajes_chat.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 27 | `mensajes_chat.(organizacion_id, conversacion_id)` | `conversaciones.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 28 | `alertas.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 29 | `alertas.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 30 | `alertas.asignada_a` | `usuarios.id` | N:1 | Opcional (nullable) |
| 31 | `informes.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 32 | `informes.creado_por` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 33 | `informes.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`campana_id` nullable) |
| 34 | `informes.(organizacion_id, busqueda_competencia_id)` | `busquedas_competencia.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`busqueda_competencia_id` nullable) |
| 35 | `informes.(organizacion_id, conversacion_id)` | `conversaciones.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`conversacion_id` nullable) |
| 36 | `aceptaciones_documentos.usuario_id` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 37 | `aceptaciones_documentos.organizacion_id` | `organizaciones.id` | N:1 | Opcional (nullable) |
| 38 | `eventos_auditoria.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 39 | `eventos_auditoria.usuario_id` | `usuarios.id` | N:1 | Opcional (nullable, `ON DELETE SET NULL`) |
| 40 | `solicitudes_eliminacion.usuario_id` | `usuarios.id` | N:1 | Obligatoria (`not null`) |
| 41 | `solicitudes_eliminacion.organizacion_id` | `organizaciones.id` | N:1 | Opcional (nullable) |
| 42 | `marcas.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 43 | `campanas.(organizacion_id, marca_id)` | `marcas.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`marca_id` nullable) |
| 44 | `metas_campana.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 45 | `metas_campana.(organizacion_id, campana_id)` | `campanas.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 46 | `consultas_geo.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 47 | `consultas_geo.(organizacion_id, marca_id)` | `marcas.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`marca_id` nullable) |
| 48 | `consultas_geo.creada_por` | `usuarios.id` | N:1 | Opcional (nullable, `ON DELETE SET NULL`) |
| 49 | `ejecuciones_ia.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 50 | `ejecuciones_ia.usuario_id` | `usuarios.id` | N:1 | Opcional (nullable, `ON DELETE SET NULL`) |
| 51 | `respuestas_geo.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 52 | `respuestas_geo.(organizacion_id, consulta_id)` | `consultas_geo.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 53 | `respuestas_geo.(organizacion_id, ejecucion_id)` | `ejecuciones_ia.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 54 | `menciones_geo.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 55 | `menciones_geo.(organizacion_id, respuesta_id)` | `respuestas_geo.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |
| 56 | `menciones_geo.(organizacion_id, marca_id)` | `marcas.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`marca_id` nullable) |
| 57 | `menciones_geo.(organizacion_id, competidor_id)` | `competidores.(organizacion_id, id)` | N:1 (compuesta) | Opcional (`competidor_id` nullable) |
| 58 | `fuentes_citadas_geo.organizacion_id` | `organizaciones.id` | N:1 | Obligatoria (`not null`) |
| 59 | `fuentes_citadas_geo.(organizacion_id, respuesta_id)` | `respuestas_geo.(organizacion_id, id)` | N:1 (compuesta) | Obligatoria (`not null`) |

---

## 4. Índices de consulta, triggers y reglas `ON DELETE` (migración v2)

### Índices de rendimiento
- `idx_campanas_org_estado` sobre `campanas(organizacion_id, estado)`
- `idx_metricas_campana_campana_observada` sobre `metricas_campana(campana_id, observada_en)`
- `idx_alertas_org_estado` sobre `alertas(organizacion_id, estado)`
- `idx_mensajes_chat_conv_creado` sobre `mensajes_chat(conversacion_id, creado_en)`
- `idx_ejecuciones_ia_org_agente_creada` sobre `ejecuciones_ia(organizacion_id, agente, creada_en)`
- `idx_respuestas_geo_consulta_creada` sobre `respuestas_geo(consulta_id, creada_en)`

### Triggers de timestamps
- Función `actualizar_timestamp_modificacion()` ejecutada `BEFORE UPDATE` mediante:
  - `trg_usuarios_actualizado_en` → actualiza `usuarios.actualizado_en`
  - `trg_campanas_actualizada_en` → actualiza `campanas.actualizada_en`
  - `trg_conversaciones_actualizada_en` → actualiza `conversaciones.actualizada_en`

### Reglas `ON DELETE SET NULL` para anonimización/baja sin bloqueos
Configuradas en las 7 claves foráneas opcionales hacia `usuarios(id)`:
- `tareas_campana.asignada_a`
- `analisis_campana.creado_por`
- `busquedas_competencia.solicitada_por`
- `alertas.asignada_a`
- `eventos_auditoria.usuario_id`
- `consultas_geo.creada_por`
- `ejecuciones_ia.usuario_id`

### Aislamiento entre organizaciones (`organizacion_id`)
Todas las tablas operativas (incluida `competidores_busqueda`, excepto `usuarios`) contienen `organizacion_id` referenciando a `organizaciones.id`. Las tablas padre (`campanas`, `competidores`, `busquedas_competencia` y `conversaciones`) definen índices únicos compuestos `(organizacion_id, id)` y las tablas hijas usan referencias compuestas `(organizacion_id, <fk>)` para impedir a nivel relacional que un registro se vincule con otro de una organización distinta.

La autorización de usuarios y la verificación de que cada usuario pertenezca a la organización correspondiente **también deben validarse en el backend**; estas claves foráneas compuestas refuerzan la integridad de los datos, pero **no sustituyen** los controles de autenticación y autorización.
