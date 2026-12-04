# ADR-0001: Acceso a la base de datos y uso de Supabase como alojamiento de PostgreSQL

- **Fecha:** 4 de diciembre de 2026
- **Estado:** Propuesto (pendiente de implementación y verificación en el proyecto real de Supabase)
- **Proyecto:** Órbita — Desarrollo Web Full Stack, FWD Costa Rica

---

## Contexto

La guía oficial del proyecto final establece un stack compuesto por **React** en el frontend, **Node.js con Express** organizado por capas en el backend, una **base de datos SQL relacional**, y autenticación propia mediante **`bcrypt` y JWT** firmados en el servidor con credenciales almacenadas en `.env`.

El proyecto evalúa utilizar **Supabase** como plataforma de alojamiento gestionado para PostgreSQL. Sin embargo, Supabase incluye por defecto servicios adicionales como Supabase Auth y la Data API (PostgREST/GraphQL), que pueden generar confusión arquitectónica o exponer tablas si no se define con claridad el límite entre la base de datos y la capa de aplicación.

---

## Decisión

1. **Supabase solo como alojamiento de PostgreSQL:** Supabase se utilizará únicamente como servicio gestionado para alojar la base de datos PostgreSQL de Órbita.
2. **React solo se comunica con Express:** el frontend en React consumirá exclusivamente la API del backend en Express. No utilizará clientes de Supabase ni accederá directamente a PostgreSQL.
3. **Conexión directa desde Express:** el backend en Express se conectará directamente a PostgreSQL utilizando credenciales privadas configuradas mediante variables de entorno en el servidor (`.env`, excluido del repositorio).
4. **Autenticación propia en Express:** el registro, el inicio de sesión y la verificación de contraseñas se implementarán en Express con la tabla `usuarios`, `bcrypt` y tokens JWT. **No se utilizará Supabase Auth.**
5. **Sin uso de la Data API de Supabase:** la aplicación no utilizará la Data API de Supabase para sus operaciones. Desactivar la Data API (o mantener las tablas en un esquema no expuesto) queda como **configuración pendiente de verificar en el proyecto real de Supabase**.
6. **Autorización obligatoria en el backend:** en cada ruta protegida, Express validará el JWT, el rol del usuario (`administrador` o `analista`) y su membresía activa en la organización correspondiente (`miembros_organizacion.activo = true`), como complemento a las claves foráneas compuestas del esquema relacional.
7. **Credenciales solo en el servidor:** las credenciales y las conexiones a PostgreSQL permanecerán exclusivamente en el backend; nunca se incluirán ni expondrán en React.
8. **RLS y permisos de base de datos pendientes:** la estrategia de Row Level Security (RLS) y los permisos del usuario de base de datos quedan **pendientes de definir y verificar antes de producción**. Este documento **no afirma que RLS esté configurado** ni que desactivar la Data API sustituya los controles de autorización del backend.

---

## Consecuencias

### Positivas
- **Alineación con la guía oficial:** cumple el requisito de autenticación propia con Express, `bcrypt` y JWT sin depender de Supabase Auth.
- **Menor acoplamiento al proveedor:** al usar PostgreSQL estándar desde Express, la base de datos puede migrarse a otro proveedor de PostgreSQL sin reescribir la capa de autenticación ni los clientes del frontend.
- **Límite de confianza claro:** toda lectura y escritura de la aplicación pasa por un único punto de control (middlewares y servicios de Express).

### Riesgos y compensaciones
- **Responsabilidad total en Express:** cualquier omisión en los middlewares de autenticación, rol o membresía por organización expondría datos entre espacios; se requieren pruebas unitarias específicas sobre estos controles.
- **Riesgo de exposición por configuración por defecto en Supabase:** si el esquema `public` queda expuesto a la Data API sin desactivarla o sin configurar RLS restrictivo, existiría una vía de acceso ajena a Express.
- **Gestión de conexiones:** al conectarse directamente desde Express a PostgreSQL gestionado, habrá que revisar el modo de *connection pooling* y TLS/SSL del proveedor.

---

## Pasos pendientes

1. **Verificar en el proyecto real de Supabase** si se desactiva la Data API o si las tablas se alojan en un esquema no expuesto.
2. **Definir y verificar la estrategia de RLS y los privilegios mínimos** del rol de base de datos usado por Express antes de pasar a producción (si alguna tabla quedara expuesta a la Data API, configurar RLS y permisos restrictivos antes de usarla).
3. **Documentar las variables de entorno** necesarias en `.env.example` (solo nombres, nunca valores reales), incluyendo `DATABASE_URL` y el secreto/expiración de JWT.
4. **Verificar parámetros de conexión** (SSL/TLS y compatibilidad con el *pooler* de conexiones de Supabase) al iniciar la implementación del backend.
5. **Implementar y probar en Express** los middlewares de validación de JWT, rol y membresía activa por organización, junto con pruebas unitarias en Jest.
