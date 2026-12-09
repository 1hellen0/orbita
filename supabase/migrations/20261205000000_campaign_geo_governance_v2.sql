-- Migración incremental v2: marcas, metas KPI, observatorio GEO, trazabilidad IA,
-- solicitudes de datos (Ley N.° 8968), roles adicionales, índices, triggers y ON DELETE SET NULL.
-- Compatible con PostgreSQL 15+. No modifica las migraciones previas.

-- 1. Nuevos valores en enum rol_organizacion
ALTER TYPE "rol_organizacion" ADD VALUE IF NOT EXISTS 'cliente';
ALTER TYPE "rol_organizacion" ADD VALUE IF NOT EXISTS 'auditor';

-- 2. Nuevos enums
CREATE TYPE "prominencia_mencion" AS ENUM (
  'recomendada',
  'comparada',
  'secundaria',
  'ausente'
);

CREATE TYPE "tono_mencion" AS ENUM (
  'positivo',
  'neutral',
  'negativo',
  'mixto'
);

CREATE TYPE "estado_ejecucion_ia" AS ENUM (
  'pendiente',
  'completada',
  'error',
  'timeout'
);

CREATE TYPE "tipo_solicitud_datos" AS ENUM (
  'acceso',
  'rectificacion',
  'eliminacion',
  'anonimizacion'
);

CREATE TYPE "estado_solicitud_datos" AS ENUM (
  'pendiente',
  'en_revision',
  'completada',
  'rechazada'
);

-- 3. Nuevas tablas (marcas, metas, observatorio GEO, ejecuciones IA y solicitudes de eliminación)
CREATE TABLE "marcas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "nombre" varchar(180) NOT NULL,
  "dominio" varchar(500),
  "sector" varchar(100),
  "activo" boolean NOT NULL DEFAULT true,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "uq_marcas_org_id" ON "marcas" ("organizacion_id", "id");

CREATE TABLE "metas_campana" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "campana_id" uuid NOT NULL,
  "nombre_metrica" varchar(100) NOT NULL,
  "valor_objetivo" numeric(16,4) NOT NULL,
  "umbral_desviacion_pct" numeric(5,2),
  "unidad" varchar(40),
  "periodo_inicio" date,
  "periodo_fin" date,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "consultas_geo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "marca_id" uuid,
  "creada_por" uuid,
  "texto" text NOT NULL,
  "etiquetas" jsonb,
  "frecuencia" frecuencia_busqueda NOT NULL DEFAULT 'bajo_demanda',
  "activa" boolean NOT NULL DEFAULT true,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "uq_consultas_geo_org_id" ON "consultas_geo" ("organizacion_id", "id");

CREATE TABLE "ejecuciones_ia" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "usuario_id" uuid,
  "agente" varchar(80) NOT NULL,
  "proveedor" varchar(80) NOT NULL,
  "modelo" varchar(120) NOT NULL,
  "parametros_json" jsonb,
  "estado" estado_ejecucion_ia NOT NULL DEFAULT 'pendiente',
  "error_saneado" text,
  "tokens_entrada" int,
  "tokens_salida" int,
  "latencia_ms" int,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "uq_ejecuciones_ia_org_id" ON "ejecuciones_ia" ("organizacion_id", "id");

CREATE TABLE "respuestas_geo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "consulta_id" uuid NOT NULL,
  "ejecucion_id" uuid NOT NULL,
  "respuesta_cruda" text NOT NULL,
  "metadatos_modelo" jsonb,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "uq_respuestas_geo_org_id" ON "respuestas_geo" ("organizacion_id", "id");

CREATE TABLE "menciones_geo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "respuesta_id" uuid NOT NULL,
  "es_marca_propia" boolean NOT NULL DEFAULT false,
  "marca_id" uuid,
  "competidor_id" uuid,
  "prominencia" prominencia_mencion NOT NULL,
  "tono" tono_mencion NOT NULL,
  "fragmento_evidencia" text,
  "confianza" numeric(4,3),
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "fuentes_citadas_geo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organizacion_id" uuid NOT NULL,
  "respuesta_id" uuid NOT NULL,
  "url_fuente" varchar(1000),
  "dominio" varchar(255),
  "titulo" varchar(250),
  "sin_fuente" boolean NOT NULL DEFAULT false,
  "creada_en" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "solicitudes_eliminacion" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "usuario_id" uuid NOT NULL,
  "organizacion_id" uuid,
  "tipo" tipo_solicitud_datos NOT NULL,
  "estado" estado_solicitud_datos NOT NULL DEFAULT 'pendiente',
  "motivo" text,
  "solicitada_en" timestamptz NOT NULL DEFAULT now(),
  "procesada_en" timestamptz,
  "observacion" text
);

COMMENT ON TABLE "solicitudes_eliminacion" IS 'Registra solicitudes de acceso, rectificación, eliminación o anonimización (Ley N.° 8968).';

-- 4. Columna nullable marca_id en campanas + FK compuesta
ALTER TABLE "campanas"
  ADD COLUMN IF NOT EXISTS "marca_id" uuid;

ALTER TABLE "campanas"
  ADD CONSTRAINT "fk_campanas_org_marca"
  FOREIGN KEY ("organizacion_id", "marca_id")
  REFERENCES "marcas" ("organizacion_id", "id");

-- 5. Claves foráneas de las nuevas tablas (con aislamiento por organizacion_id)
ALTER TABLE "marcas"
  ADD CONSTRAINT "fk_marcas_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "metas_campana"
  ADD CONSTRAINT "fk_metas_campana_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "metas_campana"
  ADD CONSTRAINT "fk_metas_campana_org_campana"
  FOREIGN KEY ("organizacion_id", "campana_id") REFERENCES "campanas" ("organizacion_id", "id");

ALTER TABLE "consultas_geo"
  ADD CONSTRAINT "fk_consultas_geo_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "consultas_geo"
  ADD CONSTRAINT "fk_consultas_geo_org_marca"
  FOREIGN KEY ("organizacion_id", "marca_id") REFERENCES "marcas" ("organizacion_id", "id");

ALTER TABLE "consultas_geo"
  ADD CONSTRAINT "fk_consultas_geo_creada_por"
  FOREIGN KEY ("creada_por") REFERENCES "usuarios" ("id") ON DELETE SET NULL;

ALTER TABLE "ejecuciones_ia"
  ADD CONSTRAINT "fk_ejecuciones_ia_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "ejecuciones_ia"
  ADD CONSTRAINT "fk_ejecuciones_ia_usuario"
  FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE SET NULL;

ALTER TABLE "respuestas_geo"
  ADD CONSTRAINT "fk_respuestas_geo_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "respuestas_geo"
  ADD CONSTRAINT "fk_respuestas_geo_org_consulta"
  FOREIGN KEY ("organizacion_id", "consulta_id") REFERENCES "consultas_geo" ("organizacion_id", "id");

ALTER TABLE "respuestas_geo"
  ADD CONSTRAINT "fk_respuestas_geo_org_ejecucion"
  FOREIGN KEY ("organizacion_id", "ejecucion_id") REFERENCES "ejecuciones_ia" ("organizacion_id", "id");

ALTER TABLE "menciones_geo"
  ADD CONSTRAINT "fk_menciones_geo_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "menciones_geo"
  ADD CONSTRAINT "fk_menciones_geo_org_respuesta"
  FOREIGN KEY ("organizacion_id", "respuesta_id") REFERENCES "respuestas_geo" ("organizacion_id", "id");

ALTER TABLE "menciones_geo"
  ADD CONSTRAINT "fk_menciones_geo_org_marca"
  FOREIGN KEY ("organizacion_id", "marca_id") REFERENCES "marcas" ("organizacion_id", "id");

ALTER TABLE "menciones_geo"
  ADD CONSTRAINT "fk_menciones_geo_org_competidor"
  FOREIGN KEY ("organizacion_id", "competidor_id") REFERENCES "competidores" ("organizacion_id", "id");

ALTER TABLE "fuentes_citadas_geo"
  ADD CONSTRAINT "fk_fuentes_citadas_geo_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

ALTER TABLE "fuentes_citadas_geo"
  ADD CONSTRAINT "fk_fuentes_citadas_geo_org_respuesta"
  FOREIGN KEY ("organizacion_id", "respuesta_id") REFERENCES "respuestas_geo" ("organizacion_id", "id");

ALTER TABLE "solicitudes_eliminacion"
  ADD CONSTRAINT "fk_solicitudes_eliminacion_usuario"
  FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id");

ALTER TABLE "solicitudes_eliminacion"
  ADD CONSTRAINT "fk_solicitudes_eliminacion_organizacion"
  FOREIGN KEY ("organizacion_id") REFERENCES "organizaciones" ("id");

-- 6. Índices de consulta frecuente
CREATE INDEX "idx_campanas_org_estado"
  ON "campanas" ("organizacion_id", "estado");

CREATE INDEX "idx_metricas_campana_campana_observada"
  ON "metricas_campana" ("campana_id", "observada_en");

CREATE INDEX "idx_alertas_org_estado"
  ON "alertas" ("organizacion_id", "estado");

CREATE INDEX "idx_mensajes_chat_conv_creado"
  ON "mensajes_chat" ("conversacion_id", "creado_en");

CREATE INDEX "idx_ejecuciones_ia_org_agente_creada"
  ON "ejecuciones_ia" ("organizacion_id", "agente", "creada_en");

CREATE INDEX "idx_respuestas_geo_consulta_creada"
  ON "respuestas_geo" ("consulta_id", "creada_en");

-- 7. Función y triggers BEFORE UPDATE para timestamps de modificación
CREATE OR REPLACE FUNCTION "actualizar_timestamp_modificacion"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'usuarios' THEN
    NEW."actualizado_en" := now();
  ELSE
    NEW."actualizada_en" := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "trg_usuarios_actualizado_en"
  BEFORE UPDATE ON "usuarios"
  FOR EACH ROW
  EXECUTE FUNCTION "actualizar_timestamp_modificacion"();

CREATE TRIGGER "trg_campanas_actualizada_en"
  BEFORE UPDATE ON "campanas"
  FOR EACH ROW
  EXECUTE FUNCTION "actualizar_timestamp_modificacion"();

CREATE TRIGGER "trg_conversaciones_actualizada_en"
  BEFORE UPDATE ON "conversaciones"
  FOR EACH ROW
  EXECUTE FUNCTION "actualizar_timestamp_modificacion"();

-- 8. Ajuste de FKs opcionales existentes hacia usuarios(id) con ON DELETE SET NULL
DO $$
DECLARE
  r record;
  target_col record;
BEGIN
  FOR target_col IN
    SELECT * FROM (VALUES
      ('tareas_campana', 'asignada_a', 'fk_tareas_campana_asignada_a'),
      ('analisis_campana', 'creado_por', 'fk_analisis_campana_creado_por'),
      ('busquedas_competencia', 'solicitada_por', 'fk_busquedas_competencia_solicitada_por'),
      ('alertas', 'asignada_a', 'fk_alertas_asignada_a'),
      ('eventos_auditoria', 'usuario_id', 'fk_eventos_auditoria_usuario')
    ) AS t(tbl, col, new_name)
  LOOP
    FOR r IN
      SELECT con.conname
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
      WHERE nsp.nspname = 'public'
        AND rel.relname = target_col.tbl
        AND con.contype = 'f'
        AND att.attname = target_col.col
    LOOP
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', target_col.tbl, r.conname);
    END LOOP;

    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES "usuarios" ("id") ON DELETE SET NULL',
      target_col.tbl, target_col.new_name, target_col.col
    );
  END LOOP;
END;
$$;
