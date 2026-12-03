# Estado y Pendientes — Primer Avance Teórico (Órbita)

- **Proyecto:** Órbita
- **Estudiante:** Hellen Quesada Rojas
- **Profesor:** Barry Vega
- **Programa:** Desarrollo Web Full Stack, FWD Costa Rica
- **Grupo:** No indicado
- **Fecha de este avance:** Jueves 3 de diciembre de 2026
- **Fecha del segundo avance:** Miércoles 9 de diciembre de 2026
- **Naturaleza de la entrega:** Avance teórico de planificación y diseño conceptual (no es una demostración funcional).

---

## 1. Fuentes revisadas

| Archivo | Fecha | Estado / Uso |
| :--- | :--- | :--- |
| `Anteproyecto_Orbita.docx` | 26/11/2026 | **Disponible.** Base del concepto anterior (observatorio de presencia de marca en IA), roles, requerimientos, historias, entidades conceptuales y cronograma original. |
| `Proyecto_Final_FullStack_FWD (1).pdf` y `(1) (1).pdf` | Noviembre 2026 | **Disponible.** Guía oficial del proyecto final (estructura, stack obligatorio, 8 agentes, API externa, 3 workflows n8n, gobernanza y fechas). |
| `Mockups_Orbita.pdf` | 26/11/2026 | **Disponible (9 láminas).** Reutilizado para acceso, paneles por rol, módulo M5 (presencia en IA), Search Console, perfil y vista móvil. No cubre las pantallas nuevas de campañas. |
| `Libro_de_Marca_Orbita.pdf` | 26/11/2026 | **Disponible (10 páginas).** Identidad visual propia de Órbita (logotipo, paleta, tipografía, voz y aplicaciones). Requiere actualizar misión, visión y promesa al alcance híbrido. |
| `Plan_de_Produccion_FWD.pdf` | Noviembre 2026 | **Disponible.** Guía de referencia para el despliegue futuro; el plan propio aún no inicia. |
| `Estudio creativo con panel de marketing.png` | 01/12/2026 | **Material nuevo (complementario).** Posterior a `Mockups_Orbita.pdf` y `Libro_de_Marca_Orbita.pdf`. Sin acceso a la landing de Stitch, no se pudo confirmar visualmente si es la imagen final o una referencia anterior; registrada aparte (14.3) y evaluada en coherencia de marca por separado (15.5). |
| Landing de Stitch e imagen final del encabezado | Posterior al 26/11/2026 | **Material nuevo (complementario) / pendiente de identificación.** No se encontró captura ni exportación local de la landing de Stitch para confirmar visualmente la imagen final ni revisar la pantalla. |
| Repositorio `orbita` (GitHub) | 03/12/2026 | **En progreso.** Ya contiene el primer avance teórico en la rama `main` (commit `2c04d05`, *Add Orbita theoretical advance*). Aún no hay código de la aplicación, base de datos, SQL, DBML ni exportaciones de n8n. |

**Fuentes no encontradas (marcadas como pendientes):**
- Diagrama ER de dbdiagram o archivo `.dbml` de Órbita.
- Diccionario de datos con tipos de campo y restricciones.
- Exportaciones JSON de workflows de n8n.
- Textos de política de privacidad y términos y condiciones.
- Código fuente de frontend, backend o pruebas unitarias.

---

## 2. Resumen de estado por componente

> **Nota de honestidad:** A la fecha (3 de diciembre de 2026) **ningún componente se encuentra en estado Implementado**. No existe aplicación web, conexión a Supabase/PostgreSQL, tablas creadas, autenticación operativa, agentes de IA ejecutándose, búsquedas automáticas ni alertas activas.

| Componente | Estado | Observación |
| :--- | :--- | :--- |
| Anteproyecto actualizado (DOCX y PDF) | **En progreso** | Generado para revisión del primer avance teórico. |
| Alcance híbrido, objetivos, RF, RNF y HU | **Diseñado** | Campañas como núcleo + presencia en IA como módulo M5 de investigación previa. |
| Mockups base (acceso, roles, M5, Search Console, perfil, móvil) | **Diseñado** | Corresponden al archivo `Mockups_Orbita.pdf` (alcance anterior; base visual vigente). |
| Libro de marca de Órbita | **Diseñado** | Identidad propia definida. Pendiente unificar tipografía (Newsreader+Inter vs. Inter/Aptos), actualizar misión/visión y añadir favicon, papelería y firma de correo. |
| Repositorio GitHub | **En progreso** | Contiene el primer avance teórico en la rama `main` (commit `2c04d05`); faltan ramas `develop` / `feature/*`, estructura de código de la aplicación, base de datos y pruebas. |
| Diagrama ER (dbdiagram / DBML) y diccionario de datos | **Pendiente** | Solo existe una lista conceptual de entidades en la sección 13 del documento. |
| Mockups de campañas, tareas, métricas, chat, recordatorios e informes PDF | **Pendiente** | Faltan pantallas en escritorio y móvil, recuperación de contraseña y flujo completo de eliminación de cuenta. |
| Materiales nuevos de la landing (Stitch e imagen de encabezado) | **En progreso** | Separados de `Mockups_Orbita.pdf` y `Libro_de_Marca_Orbita.pdf`. La imagen final de Stitch queda **pendiente de identificación** por falta de captura/exportación local. Evaluación de coherencia en 15.5 (desviaciones: paleta verde/lila/lima y ausencia de logotipo; la ausencia de personas no se considera desviación por haberse pedido sin mujer). |
| Frontend (React) y Backend (Node.js + Express por capas) | **Pendiente** | Sin código iniciado. |
| Base de datos PostgreSQL (Supabase en evaluación) | **Pendiente** | Propuesta: usar Supabase solo como PostgreSQL gestionado. Sin tablas ni conexión. |
| Autenticación (`bcrypt` + `JWT`) y autorización por rol | **Pendiente** | Se plantea en Express según la guía oficial. Delegar en Supabase Auth requeriría aprobación expresa del profesor. |
| Agentes de IA (A1 a A8) | **Pendiente** | Diseñados a nivel funcional (propósito, entradas y salidas). Proveedor/modelo aún por definir. |
| APIs externas | **Pendiente** | Proveedores de señales de demanda y competidores por definir; Google Search Console API propuesta para M5. |
| Workflows de n8n (WF-01 a WF-03) | **Pendiente** | Propuestos (recordatorios, desviaciones, eliminación de datos). Sin exportaciones JSON. |
| Política de privacidad, términos y condiciones y flujo de eliminación | **Pendiente** | Referencia definida (Ley N.° 8968 de Costa Rica), textos e implementación pendientes. |
| Pruebas unitarias (Jest) y Plan de producción | **Pendiente** | Sin iniciar. |

---

## 3. Siguientes pasos prioritarios (hacia el 9 de diciembre de 2026)

1. **04/12:** Crear el diagrama ER en dbdiagram, el diccionario de datos y los mockups faltantes (campañas, tareas, métricas, chat, recordatorios, informes PDF y vistas móviles).
2. **05/12:** Estructurar el repositorio con ramas (`main`, `develop`, `feature/*`), arquitectura Express por capas, `.env.example` (sin credenciales) y scripts SQL con *seed*. Confirmar proveedor de PostgreSQL.
3. **06/12:** Implementar autenticación (`bcrypt` + `JWT`), aceptación de términos y autorización por rol y espacio (`HU-01`, `HU-02`, `HU-14`).
4. **07/12:** Implementar módulos base (campañas, tareas, métricas y detección determinista de desviaciones), bitácora de IA y confirmar al menos una API externa real.
5. **08/12:** Exportar los workflows de n8n, agregar pruebas unitarias en Jest y redactar política de privacidad, términos y flujo de eliminación.
6. **Validar con el profesor:** confirmar el alcance híbrido, el alcance mínimo demostrable para el 9 de diciembre y el uso de Supabase como alojamiento de PostgreSQL.
