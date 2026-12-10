-- Guarda la salida estructurada de cada ejecución de agente de IA.
-- Idempotente: se puede ejecutar más de una vez sin efectos adicionales.
ALTER TABLE public.ejecuciones_ia ADD COLUMN IF NOT EXISTS resultado_json JSONB;
