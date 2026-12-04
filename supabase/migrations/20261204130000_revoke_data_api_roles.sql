-- Restringe el acceso de los roles de Data API a las tablas de la aplicaci?n.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated;

-- Evita que las nuevas tablas reciban estos permisos autom?ticamente.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;
