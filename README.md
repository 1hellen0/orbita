# Órbita

Plataforma conceptual de marketing con inteligencia artificial orientada a ayudar a equipos de marketing a planificar, monitorear y analizar campañas con evidencia.

> **Estado del proyecto:** Primer avance teórico entregado (3 de diciembre de 2026). Este repositorio contiene únicamente documentación de planificación y diseño conceptual; **aún no existe una aplicación funcional, base de datos creada, autenticación operativa, agentes de IA activos ni automatizaciones conectadas.**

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

- **Entregado / en revisión:** Primer avance teórico (3 de diciembre de 2026) con alcance, objetivos, requerimientos, historias de usuario, propuesta de arquitectura, mockups base e identidad de marca.
- **Pendiente:** Diagrama ER y diccionario de datos, mockups de pantallas nuevas de campañas, implementación del frontend y backend, creación y conexión de la base de datos, autenticación y roles, integraciones de IA y APIs externas, exportación de workflows en n8n, textos legales y pruebas unitarias.
- **Próximo hito:** Segundo avance obligatorio el 9 de diciembre de 2026.

## Stack tecnológico propuesto

Según la guía oficial del proyecto final, la arquitectura **propuesta** (aún no creada ni conectada) es la siguiente:

| Capa | Tecnología propuesta | Estado |
| :--- | :--- | :--- |
| Frontend | React | Propuesto (pendiente) |
| Backend | Node.js con Express (arquitectura por capas) | Propuesto (pendiente) |
| Base de datos | PostgreSQL (Supabase en evaluación como alojamiento gestionado) | Propuesto (pendiente) |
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
