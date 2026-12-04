-- Migración inicial generada automáticamente desde database/diagram/orbita.dbml
-- Herramienta: @dbml/core v13.1.0 (exporter.export(..., 'postgres'))
-- Nota: No incluye RLS, políticas, triggers ni acciones ON DELETE no definidas en el DBML.
CREATE TYPE "rol_organizacion" AS ENUM (
  'administrador',
  'analista'
);

CREATE TYPE "estado_campana" AS ENUM (
  'borrador',
  'planificacion',
  'activa',
  'pausada',
  'completada',
  'cancelada'
);

CREATE TYPE "frecuencia_busqueda" AS ENUM (
  'bajo_demanda',
  'diaria',
  'semanal',
  'mensual'
);

CREATE TYPE "estado_busqueda" AS ENUM (
  'pendiente',
  'en_proceso',
  'completada',
  'error',
  'pausada'
);

CREATE TYPE "rol_mensaje" AS ENUM (
  'usuario',
  'asistente'
);

CREATE TYPE "estado_alerta" AS ENUM (
  'pendiente',
  'vista',
  'resuelta'
);

CREATE TYPE "tipo_informe" AS ENUM (
  'campana',
  'competencia',
  'analisis_chat'
);

CREATE TABLE "organizaciones" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "nombre" varchar(150) NOT NULL,
  "sector" varchar(100),
  "pais" varchar(100),
  "zona_horaria" varchar(60) NOT NULL DEFAULT 'America/Costa_Rica',
  "creada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "usuarios" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "nombre" varchar(150) NOT NULL,
  "correo" varchar(255) UNIQUE NOT NULL,
  "password_hash" varchar(255) NOT NULL,
  "activo" boolean NOT NULL DEFAULT true,
  "creado_en" timestamptz NOT NULL DEFAULT (now()),
  "actualizado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "miembros_organizacion" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "usuario_id" uuid NOT NULL,
  "rol" rol_organizacion NOT NULL DEFAULT 'analista',
  "activo" boolean NOT NULL DEFAULT true,
  "agregado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "campanas" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "creada_por" uuid NOT NULL,
  "nombre" varchar(180) NOT NULL,
  "descripcion" text,
  "objetivo" text,
  "publico_objetivo" text,
  "estado" estado_campana NOT NULL DEFAULT 'borrador',
  "fecha_lanzamiento_aproximada" timestamptz,
  "fecha_lanzamiento_real" timestamptz,
  "presupuesto" numeric(12,2),
  "moneda" char(3),
  "creada_en" timestamptz NOT NULL DEFAULT (now()),
  "actualizada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "canales_campana" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "canal" varchar(80) NOT NULL,
  "creado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "tareas_campana" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "asignada_a" uuid,
  "titulo" varchar(180) NOT NULL,
  "descripcion" text,
  "completada" boolean NOT NULL DEFAULT false,
  "fecha_limite" timestamptz,
  "completada_en" timestamptz,
  "creada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "analisis_campana" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "tipo" varchar(40) NOT NULL,
  "periodo_inicio" date,
  "periodo_fin" date,
  "resumen" text,
  "recomendaciones" jsonb,
  "creado_por" uuid,
  "creado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "metricas_campana" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "canal" varchar(80),
  "nombre_metrica" varchar(100) NOT NULL,
  "valor" numeric(16,4) NOT NULL,
  "unidad" varchar(40),
  "periodo_inicio" date,
  "periodo_fin" date,
  "fuente" varchar(180),
  "observada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "competidores" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "nombre" varchar(180) NOT NULL,
  "sitio_web" varchar(500),
  "sector" varchar(100),
  "activo" boolean NOT NULL DEFAULT true,
  "creado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "busquedas_competencia" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "solicitada_por" uuid,
  "consulta" text NOT NULL,
  "sector" varchar(100),
  "mercado" varchar(100),
  "periodo_inicio" date,
  "periodo_fin" date,
  "frecuencia" frecuencia_busqueda NOT NULL DEFAULT 'bajo_demanda',
  "estado" estado_busqueda NOT NULL DEFAULT 'pendiente',
  "ultima_busqueda_en" timestamptz,
  "proxima_busqueda_en" timestamptz,
  "activa" boolean NOT NULL DEFAULT true,
  "creada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "competidores_busqueda" (
  "organizacion_id" uuid NOT NULL,
  "busqueda_id" uuid NOT NULL,
  "competidor_id" uuid NOT NULL,
  PRIMARY KEY ("busqueda_id", "competidor_id")
);

CREATE TABLE "hallazgos_competencia" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "busqueda_id" uuid NOT NULL,
  "competidor_id" uuid,
  "titulo" varchar(250),
  "canal" varchar(80),
  "resumen_observado" text NOT NULL,
  "interpretacion_ia" text,
  "url_fuente" varchar(1000) NOT NULL,
  "publicada_en" timestamptz,
  "consultada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "conversaciones" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "usuario_id" uuid NOT NULL,
  "titulo" varchar(180),
  "creada_en" timestamptz NOT NULL DEFAULT (now()),
  "actualizada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "mensajes_chat" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "conversacion_id" uuid NOT NULL,
  "rol" rol_mensaje NOT NULL,
  "contenido" text NOT NULL,
  "contexto_utilizado" jsonb,
  "creado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "alertas" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "asignada_a" uuid,
  "tipo" varchar(60) NOT NULL,
  "mensaje" text NOT NULL,
  "estado" estado_alerta NOT NULL DEFAULT 'pendiente',
  "programada_para" timestamptz NOT NULL,
  "vista_en" timestamptz,
  "creada_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "informes" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "creado_por" uuid NOT NULL,
  "campana_id" uuid,
  "busqueda_competencia_id" uuid,
  "conversacion_id" uuid,
  "tipo" tipo_informe NOT NULL,
  "titulo" varchar(200) NOT NULL,
  "ruta_storage" varchar(1000) NOT NULL,
  "formato" varchar(10) NOT NULL DEFAULT 'pdf',
  "generado_en" timestamptz NOT NULL DEFAULT (now()),
  CONSTRAINT "chk_informes_fuente_por_tipo" CHECK ((tipo = 'campana' AND campana_id IS NOT NULL AND busqueda_competencia_id IS NULL AND conversacion_id IS NULL) OR (tipo = 'competencia' AND busqueda_competencia_id IS NOT NULL AND campana_id IS NULL AND conversacion_id IS NULL) OR (tipo = 'analisis_chat' AND conversacion_id IS NOT NULL AND campana_id IS NULL AND busqueda_competencia_id IS NULL))
);

CREATE TABLE "aceptaciones_documentos" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "usuario_id" uuid NOT NULL,
  "organizacion_id" uuid,
  "tipo_documento" varchar(60) NOT NULL,
  "version_documento" varchar(40) NOT NULL,
  "aceptado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "eventos_auditoria" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "organizacion_id" uuid NOT NULL,
  "usuario_id" uuid,
  "accion" varchar(100) NOT NULL,
  "entidad" varchar(100) NOT NULL,
  "entidad_id" uuid,
  "resultado" varchar(40) NOT NULL,
  "creado_en" timestamptz NOT NULL DEFAULT (now())
);

CREATE UNIQUE INDEX ON "miembros_organizacion" ("organizacion_id", "usuario_id");

CREATE UNIQUE INDEX ON "campanas" ("organizacion_id", "id");

CREATE UNIQUE INDEX ON "canales_campana" ("campana_id", "canal");

CREATE UNIQUE INDEX ON "competidores" ("organizacion_id", "id");

CREATE UNIQUE INDEX ON "busquedas_competencia" ("organizacion_id", "id");

CREATE UNIQUE INDEX ON "conversaciones" ("organizacion_id", "id");

CREATE UNIQUE INDEX ON "alertas" ("campana_id", "tipo", "programada_para");

COMMENT ON COLUMN "analisis_campana"."tipo" IS 'Ejemplos: previo_lanzamiento, resultados, contingencia';

COMMENT ON COLUMN "metricas_campana"."nombre_metrica" IS 'Ejemplos: alcance, interacciones, clics, conversiones';

COMMENT ON COLUMN "alertas"."tipo" IS 'Ejemplo: lanzamiento_proximo_incompleto';

COMMENT ON COLUMN "informes"."ruta_storage" IS 'Ruta del PDF en almacenamiento privado; proveedor por definir';

COMMENT ON TABLE "aceptaciones_documentos" IS 'Registra aceptaciones de documentos legales. No sustituye controles de autorización del backend; plazo de conservación pendiente de definición.';

COMMENT ON COLUMN "aceptaciones_documentos"."tipo_documento" IS 'Ejemplos: terminos_condiciones, politica_privacidad';

COMMENT ON TABLE "eventos_auditoria" IS 'No guardar contraseñas, tokens ni contenido completo de mensajes. No sustituye controles de autorización del backend; plazo de conservación pendiente de definición.';

ALTER TABLE "miembros_organizacion" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "miembros_organizacion" ADD FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "campanas" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "campanas" ADD FOREIGN KEY ("creada_por") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "canales_campana" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "canales_campana" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "tareas_campana" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "tareas_campana" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "tareas_campana" ADD FOREIGN KEY ("asignada_a") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "analisis_campana" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "analisis_campana" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "analisis_campana" ADD FOREIGN KEY ("creado_por") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "metricas_campana" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "metricas_campana" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "competidores" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "busquedas_competencia" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "busquedas_competencia" ADD FOREIGN KEY ("solicitada_por") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "competidores_busqueda" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "competidores_busqueda" ADD FOREIGN KEY ("organizacion_id", "busqueda_id") REFERENCES "busquedas_competencia" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "competidores_busqueda" ADD FOREIGN KEY ("organizacion_id", "competidor_id") REFERENCES "competidores" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "hallazgos_competencia" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "hallazgos_competencia" ADD FOREIGN KEY ("organizacion_id", "busqueda_id") REFERENCES "busquedas_competencia" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "hallazgos_competencia" ADD FOREIGN KEY ("organizacion_id", "competidor_id") REFERENCES "competidores" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "conversaciones" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "conversaciones" ADD FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "mensajes_chat" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "mensajes_chat" ADD FOREIGN KEY ("organizacion_id", "conversacion_id") REFERENCES "conversaciones" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "alertas" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "alertas" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "alertas" ADD FOREIGN KEY ("asignada_a") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "informes" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "informes" ADD FOREIGN KEY ("creado_por") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "informes" ADD FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "informes" ADD FOREIGN KEY ("organizacion_id", "busqueda_competencia_id") REFERENCES "busquedas_competencia" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "informes" ADD FOREIGN KEY ("organizacion_id", "conversacion_id") REFERENCES "conversaciones" ("organizacion_id", "id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "aceptaciones_documentos" ADD FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "aceptaciones_documentos" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "eventos_auditoria" ADD FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "eventos_auditoria" ADD FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") DEFERRABLE INITIALLY IMMEDIATE;
