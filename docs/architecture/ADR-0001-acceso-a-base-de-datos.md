# ADR-0001: Acceso a la base de datos y uso de Supabase como alojamiento de PostgreSQL

- **Fecha:** 4 de diciembre de 2026
- **Estado:** Parcialmente aplicado en entorno de desarrollo (`orbita dev`); producción y backend Express pendientes
- **Proyecto:** Órbita — Desarrollo Web Full Stack, FWD Costa Rica

---

## Contexto

La guía oficial del proyecto final establece un stack compuesto por **React** en el frontend, **Node.js con Express** organizado por capas en el backend, una **base de datos SQL relacional**, y autenticación propia mediante **`bcrypt` y JWT** firmados en el servidor con credenciales almacenadas en `.env`.

Actualmente **Supabase** aloja la base de datos PostgreSQL en el entorno de desarrollo `orbita dev`; la preparación del proyecto principal de producción sigue pendiente. Sin embargo, Supabase incluye por defecto servicios adicionales como Supabase Auth y la Data API (PostgREST/GraphQL), que pueden generar confusión arquitectónica o exponer tablas si no se define con claridad el límite entre la base de datos y la capa de aplicación.

---

## Decisión

1. **Supabase solo como alojamiento de PostgreSQL:** Supabase se utilizará únicamente como servicio gestionado para alojar la base de datos PostgreSQL de Órbita.
2. **React solo se comunica con Express:** el frontend en React consumirá exclusivamente la API del backend en Express. No utilizará clientes de Supabase ni accederá directamente a PostgreSQL.
3. **Conexión directa desde Express:** el backend en Express se conectará directamente a PostgreSQL utilizando credenciales privadas configuradas mediante variables de entorno en el servidor (`.env`, excluido del repositorio).
4. **Autenticación propia en Express:** el registro, el inicio de sesión y la verificación de contraseñas se implementarán en Express con la tabla `usuarios`, `bcrypt` y tokens JWT. **No se utilizará Supabase Auth.**
5. **Sin uso de la Data API de Supabase:** la aplicación no utilizará la Data API de Supabase para sus operaciones. En el entorno de desarrollo `orbita dev`, la Data API **ya está desactivada** y se aplicó una segunda migración que revoca todos los privilegios actuales y predeterminados de tabla para `anon` y `authenticated` (verificado: cero permisos actuales y cero permisos predeterminados de tabla para ambos roles). Esta configuración deberá replicarse y verificarse antes de producción.
6. **Autorización obligatoria en el backend:** en cada ruta protegida, Express validará el JWT, el rol del usuario (`administrador` o `analista`) y su membresía activa en la organización correspondiente (`miembros_organizacion.activo = true`), como complemento a las claves foráneas compuestas del esquema relacional.
7. **Credenciales solo en el servidor:** las credenciales y las conexiones a PostgreSQL permanecerán exclusivamente en el backend; nunca se incluirán ni expondrán en React. `service_role` conserva privilegios amplios y debe tratarse como credencial privilegiada exclusivamente del lado servidor.
8. **RLS y permisos de base de datos pendientes antes de producción:** en `orbita dev`, **RLS está deshabilitado y no existen políticas en las 18 tablas**. La decisión final sobre RLS y los permisos del rol de conexión de Express quedan **pendientes de definir y verificar antes de producción**. Este documento **no afirma que RLS esté habilitado**, que la aplicación esté implementada ni que desactivar la Data API sustituya los controles de autorización del backend.

---

## Estado aplicado en desarrollo (`orbita dev`, 4 de diciembre de 2026)

- **Proyecto principal de producción:** no modificado.
- **Esquema aplicado en `orbita dev`:** 18 tablas, 7 enums y 39 claves foráneas; las 152 columnas coinciden con `database/diagram/orbita.dbml` en nombre, tipo, nulabilidad y valor predeterminado. Claves primarias, claves foráneas, índices únicos y `chk_informes_fuente_por_tipo` presentes y validados.
- **Superficie restringida en `orbita dev`:** Data API desactivada; privilegios actuales y predeterminados de tabla revocados para `anon` y `authenticated`; RLS deshabilitado sin políticas en las 18 tablas.
- **Aplicación:** backend Express, frontend React, autenticación `bcrypt`/JWT y pruebas unitarias aún no implementados.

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

1. **Decidir la estrategia de RLS antes de producción** y replicar en el proyecto principal la desactivación de la Data API y la revocación de privilegios de `anon` y `authenticated`.
2. **Definir el rol de conexión de Express** con privilegios mínimos (evitando usar credenciales sobreprivilegiadas innecesariamente y manteniendo `service_role` solo en el servidor).
3. **Documentar las variables de entorno** necesarias en `.env.example` (solo nombres, nunca valores reales), incluyendo `DATABASE_URL` y el secreto/expiración de JWT.
4. **Verificar parámetros de conexión (TLS/SSL y *pooling*)** al implementar el backend Express.
5. **Implementar y probar en Express** la autenticación propia (`bcrypt`/JWT), los middlewares de rol y membresía activa por organización, y las pruebas unitarias en Jest.
