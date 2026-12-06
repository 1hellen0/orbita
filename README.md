# Órbita

Plataforma conceptual de marketing con inteligencia artificial orientada a ayudar a equipos de marketing a planificar, monitorear y analizar campañas con evidencia.

> **Estado del proyecto (4 de diciembre de 2026):** Primer avance teórico entregado (3 de diciembre de 2026) y esquema relacional inicial aplicado y validado en el entorno de desarrollo `orbita dev` (18 tablas, 7 enums, 39 claves foráneas, Data API desactivada y privilegios de tabla revocados para `anon` y `authenticated`; RLS deshabilitado sin políticas). El proyecto principal de producción no se ha modificado. **Todavía no existe una aplicación funcional, backend Express, frontend React, autenticación propia (`bcrypt`/JWT), agentes de IA activos, automatizaciones conectadas ni pruebas implementadas.**

---

## Problema que resuelve

Los equipos de marketing suelen tomar decisiones con información dispersa y difícil de contrastar. **Órbita** busca centralizar el contexto de cada campaña en un solo espacio privado, reuniendo:

- **Investigación previa al lanzamiento:** señales de audiencia/demanda, campañas públicas de competidores y observación de presencia de marca en respuestas de IA, siempre con fuentes y fechas.
- **Seguimiento de campañas lanzadas:** registro de métricas, comparación frente a metas y detección de desviaciones.
- **Análisis de resultados e historial:** conservación de aprendizajes de campañas pasadas para consultarlos en nuevas decisiones.
- **Alertas internas:** recordatorios cuando se acerca la fecha estimada de lanzamiento y existen tareas de preparación incompletas.

## Alcance de la inteligencia artificial (diseñado, no implementado)

El diseño conceptual contempla agentes de IA especializados con revisión humana obligatoria para:

- Apoyar la investigación de información pública de la competencia y señales de demanda.
- Analizar datos registrados de campañas, explicar desviaciones y sugerir medidas de contingencia.
- Responder preguntas en lenguaje natural sobre el historial de campañas del espacio autorizado, indicando qué datos se utilizaron y señalando si falta información.
- Apoyar la generación de estadísticas, gráficas e informes descargables con fuentes.

*Nota:* Todas estas capacidades se encuentran definidas a nivel conceptual y **todavía no están implementadas**.

## Estado actual

- **Completado / validado en desarrollo (`orbita dev`):**
  - Primer avance teórico entregado (3 de diciembre de 2026).
  - Diagrama ER (`database/diagram/orbita.dbml`), diccionario de datos (`docs/database/diccionario_datos.md`), inventario de datos (`docs/gobernanza/inventario_datos.md`) y ADR de acceso a base de datos (`docs/architecture/ADR-0001-acceso-a-base-de-datos.md`).
  - Migración inicial aplicada y validada en el entorno de desarrollo `orbita dev` (18 tablas, 7 enums, 39 claves foráneas, 152 columnas verificadas contra el DBML, índices únicos y restricción `chk_informes_fuente_por_tipo`). El proyecto principal de producción no se ha modificado.
  - Data API de Supabase desactivada en `orbita dev` y segunda migración aplicada revocando todos los privilegios actuales y predeterminados de tabla para `anon` y `authenticated` (RLS permanece deshabilitado y sin políticas; `service_role` se mantiene como credencial privilegiada exclusivamente del lado servidor).
- **Pendiente:** Mockups de pantallas nuevas de campañas, implementación del frontend React y backend Express, autenticación propia (`bcrypt` y JWT) y autorización por rol/membresía, integraciones de IA y APIs externas, exportación de workflows en `n8n`, textos legales, pruebas unitarias y configuración/despliegue en producción (incluida la decisión sobre RLS antes de producción).
- **Próximo hito:** Segundo avance obligatorio el 9 de diciembre de 2026.

## Stack tecnológico propuesto

Según la guía oficial del proyecto final:

| Capa | Tecnología | Estado |
| :--- | :--- | :--- |
| Frontend | React | Propuesto (pendiente) |
| Backend | Node.js con Express (arquitectura por capas) | Propuesto (pendiente) |
| Base de datos | PostgreSQL alojado en Supabase | Esquema aplicado en `orbita dev`; producción pendiente |
| Autenticación y seguridad | `bcrypt` y `JWT` emitidos y validados desde el backend Express | Propuesto (pendiente) |
| Automatizaciones | `n8n` (tres workflows de negocio) | Propuesto (pendiente) |

## Entregables disponibles

- [Anteproyecto — Primer Avance Teórico (PDF)](entregables/avance_1_teorico/Anteproyecto_Orbita_Avance_1.pdf)
- [Anteproyecto — Primer Avance Teórico (DOCX)](entregables/avance_1_teorico/Anteproyecto_Orbita_Avance_1.docx)
- [Estado y Pendientes del Primer Avance (Markdown)](entregables/avance_1_teorico/Estado_y_Pendientes_Avance_1.md)

## Autoría académica

- **Proyecto:** Órbita
- **Estudiante:** Hellen Quesada Rojas
- **Profesor:** Barry Vega
- **Programa:** Desarrollo Web Full Stack — FWD Costa Rica
