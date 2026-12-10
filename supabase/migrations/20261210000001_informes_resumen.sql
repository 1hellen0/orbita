-- Guarda el contenido textual de un informe (p. ej. la conclusión guardada desde /chat).
-- La tabla informes no tenía columna para el contenido; ruta_storage sólo referencia un archivo.
-- Idempotente: se puede ejecutar más de una vez sin efectos adicionales.
ALTER TABLE public.informes ADD COLUMN IF NOT EXISTS resumen TEXT;
