-- Datos iniciales sintéticos (seed) para entorno de desarrollo/pruebas de Órbita.
-- Idempotente: utiliza UUIDs determinísticos y ON CONFLICT DO NOTHING.
-- Contraseña de prueba para los 4 usuarios demo: password
-- Hash bcrypt válido ($2b$10$...) únicamente para pruebas locales/desarrollo; NO usar en producción.

-- 1. Organización demo
INSERT INTO "organizaciones" ("id", "nombre", "sector", "pais", "zona_horaria")
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'Órbita Demo Studio',
  'Marketing Digital',
  'Costa Rica',
  'America/Costa_Rica'
)
ON CONFLICT ("id") DO NOTHING;

-- 2. Cuatro usuarios demo (uno por cada rol: administrador, analista, cliente, auditor)
INSERT INTO "usuarios" ("id", "nombre", "correo", "password_hash", "activo")
VALUES
  (
    '20000000-0000-4000-8000-000000000001',
    'Admin Demo Órbita',
    'admin.demo@orbita.example',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'Analista Demo Órbita',
    'analista.demo@orbita.example',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    'Cliente Demo Órbita',
    'cliente.demo@orbita.example',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    'Auditor Demo Órbita',
    'auditor.demo@orbita.example',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    true
  )
ON CONFLICT ("id") DO NOTHING;

-- 3. Membresías de la organización demo (4 roles)
INSERT INTO "miembros_organizacion" ("id", "organizacion_id", "usuario_id", "rol", "activo")
VALUES
  (
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'administrador',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    'analista',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000003',
    'cliente',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000004',
    'auditor',
    true
  )
ON CONFLICT ("id") DO NOTHING;

-- 4. Marca propia demo
INSERT INTO "marcas" ("id", "organizacion_id", "nombre", "dominio", "sector", "activo")
VALUES (
  '40000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'Marca Demo Órbita',
  'https://marca-demo.orbita.example',
  'Software B2B',
  true
)
ON CONFLICT ("id") DO NOTHING;

-- 5. Dos competidores demo
INSERT INTO "competidores" ("id", "organizacion_id", "nombre", "sitio_web", "sector", "activo")
VALUES
  (
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Competidor Alfa',
    'https://alfa.example',
    'Software B2B',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'Competidor Beta',
    'https://beta.example',
    'Software B2B',
    true
  )
ON CONFLICT ("id") DO NOTHING;

-- 6. Campaña activa demo
INSERT INTO "campanas" (
  "id", "organizacion_id", "marca_id", "creada_por", "nombre",
  "descripcion", "objetivo", "publico_objetivo", "estado",
  "fecha_lanzamiento_aproximada", "fecha_lanzamiento_real", "presupuesto", "moneda"
)
VALUES (
  '60000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002',
  'Campaña Lanzamiento Demo Q1',
  'Campaña sintética para validar metas KPI, métricas observadas y consultas GEO.',
  'Incrementar visitas calificadas y registros de prueba en pymes.',
  'Equipos de marketing de pymes en Costa Rica',
  'activa',
  '2026-12-01T14:00:00Z',
  '2026-12-01T14:15:00Z',
  2500.00,
  'USD'
)
ON CONFLICT ("id") DO NOTHING;

-- 7. Dos metas KPI para la campaña demo
INSERT INTO "metas_campana" (
  "id", "organizacion_id", "campana_id", "nombre_metrica",
  "valor_objetivo", "umbral_desviacion_pct", "unidad", "periodo_inicio", "periodo_fin"
)
VALUES
  (
    '70000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    'clics',
    1500.0000,
    15.00,
    'clics',
    '2026-12-01',
    '2026-12-31'
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    'conversiones',
    120.0000,
    10.00,
    'registros',
    '2026-12-01',
    '2026-12-31'
  )
ON CONFLICT ("id") DO NOTHING;

-- 8. Dos métricas observadas para la campaña demo
INSERT INTO "metricas_campana" (
  "id", "organizacion_id", "campana_id", "canal", "nombre_metrica",
  "valor", "unidad", "periodo_inicio", "periodo_fin", "fuente"
)
VALUES
  (
    '80000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    'busqueda_organica',
    'clics',
    1180.0000,
    'clics',
    '2026-12-01',
    '2026-12-05',
    'registro_demo'
  ),
  (
    '80000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    'redes_sociales',
    'conversiones',
    88.0000,
    'registros',
    '2026-12-01',
    '2026-12-05',
    'registro_demo'
  )
ON CONFLICT ("id") DO NOTHING;

-- 9. Dos consultas GEO demo
INSERT INTO "consultas_geo" (
  "id", "organizacion_id", "marca_id", "creada_por", "texto",
  "etiquetas", "frecuencia", "activa"
)
VALUES
  (
    '90000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    '¿Qué plataformas de marketing B2B recomiendan para pymes en Costa Rica?',
    '["b2b", "pymes", "costa_rica"]'::jsonb,
    'semanal',
    true
  ),
  (
    '90000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    '¿Cómo comparar herramientas de análisis de campañas con inteligencia artificial?',
    '["campanas", "ia", "comparativa"]'::jsonb,
    'mensual',
    true
  )
ON CONFLICT ("id") DO NOTHING;
