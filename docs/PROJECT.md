# Propuesta del proyecto

**Estado:** Baseline de Phase 0  
**Versión:** 0.1  
**Fecha:** 2026-09-23

## 1. Propósito

AI Job Hunter será un sistema local que ayuda a encontrar oportunidades laborales, comparar sus requisitos con la experiencia real del candidato y dejar cada resultado en un estado accionable y auditable.

El proyecto no es un bot que envía postulaciones automáticamente. Es una herramienta de apoyo para que la persona candidata decida qué oportunidades merecen la pena y conserve evidencia de cada análisis.

## 2. Objetivos

1. Descubrir ofertas desde fuentes permitidas y autorizadas.
2. Convertir datos heterogéneos en un modelo interno consistente.
3. Persistir ofertas y sus versiones de análisis en PostgreSQL.
4. Evaluar el match entre una oferta y la Candidate Knowledge Base.
5. Aplicar una política de decisión explícita, configurable y testeable.
6. Permitir que OpenCode use el sistema mediante una frontera MCP clara.
7. Dejar preparada una etapa posterior para preparar postulaciones, siempre con control humano.
8. Mantener trazabilidad entre la oferta original, el análisis, el match y la decisión.

## 3. No objetivos de la primera entrega

- Automatizar el inicio de sesión o cualquier acción dentro de LinkedIn.
- Extraer ofertas de LinkedIn mediante scraping no autorizado.
- Completar y enviar formularios automáticamente.
- Enviar mensajes, networking o postulaciones en nombre del usuario sin confirmación.
- Introducir una arquitectura de microservicios desde el inicio.
- Incorporar ATS, automatización de navegador, notificaciones o generación documental en la primera vertical.
- Sustituir la experiencia real del candidato por datos inventados por un modelo.
- Definir un modelo de IA propietario: el proveedor podrá cambiarse.

## 4. Usuarios y actores

### Candidato

Dueño de los datos y responsable final de decidir y enviar una postulación. Puede editar la Candidate Knowledge Base, revisar resultados y confirmar acciones.

### OpenCode

Orquestador interactivo. Selecciona herramientas MCP, solicita operaciones y presenta resultados. No es la fuente de verdad del dominio ni decide por sí mismo una política de negocio.

### JobHunter Core

Componente local que valida entradas, ejecuta casos de uso, aplica políticas y persiste resultados.

### Fuentes de empleo

Sistemas externos que proveen datos. Cada fuente debe tener un adaptador, una política de cumplimiento y una forma de identificar sus registros.

### Infraestructura

PostgreSQL y, más adelante, adaptadores de análisis, automatización de navegador, ATS o notificación. Ninguna infraestructura debe formar parte directamente del dominio.

## 5. Primera vertical funcional

```text
Fuente
  → descubrimiento
  → normalización
  → persistencia PostgreSQL
  → análisis
  → matching con el candidato
  → motor de decisión
```

### Entradas

- Un adaptador de fuente habilitado.
- Parámetros de búsqueda o un conjunto de ofertas importado.
- Una versión inmutable de la Candidate Knowledge Base.
- La política de matching y umbrales configurados.

### Salidas

- Oferta normalizada y persistida.
- Análisis estructurado con evidencia.
- Evaluación de match con requisitos cubiertos, faltantes y desconocidos.
- Decisión persistida con motivos, versión de política y timestamp.
- Registro de ejecución y errores para auditoría.

### Criterios de aceptación conceptuales

La vertical estará completa cuando exista un flujo de extremo a extremo reproducible que:

1. Obtenga una oferta desde una fuente de prueba o autorizada.
2. La normalice y la guarde de forma idempotente.
3. Genere un análisis con campos validados.
4. Genere un match reproducible contra un snapshot del candidato.
5. Aplique el Decision Engine sin depender de instrucciones del prompt.
6. Devuelva una decisión `IGNORE`, `SAVE` o `HUMAN_REVIEW`.
7. No envíe ninguna postulación ni ejecute acciones externas irreversibles.
8. Permita repetir la ejecución sin duplicar la oferta ni perder la trazabilidad.

## 6. Criterios de calidad

- Determinismo: mismas entradas, política y versión de análisis producen el mismo resultado operativo; si el análisis es explícitamente no determinista, se registra su versión y el resultado.
- Trazabilidad: cada decisión referencia la oferta, el snapshot del candidato, la política y el analizador utilizados.
- Seguridad: no se almacenan secretos en el repositorio; las operaciones sensibles requieren confirmación.
- Privacidad: se minimizan los datos personales enviados a proveedores de modelos.
- Testabilidad: el dominio, la normalización y las políticas se prueban sin navegador ni LLM.
- Reemplazabilidad: las fuentes, el analizador y la persistencia se consumen mediante interfaces.

## 7. Plan por fases

### Phase 0 — Foundation

- Especificación y ADRs.
- Límites de módulos, contratos e invariantes.
- Política de automatización.
- Modelo inicial de datos y Knowledge Base.
- Estructura del repositorio preparada para implementación.

### Phase 1 — Core vertical

- Implementación del núcleo y sus puertos.
- Un adaptador de fuente de prueba o autorizada.
- Normalización y persistencia PostgreSQL.
- Análisis, matching y Decision Engine.
- Tests unitarios y de integración.

### Phase 2 — Assistance

- Integración real de OpenCode/MCP.
- Herramientas de consulta y ejecución.
- Generación y revisión de documentos.
- Cola de revisión humana.

### Phase 3 — Application assistance

- Preparación de una postulación.
- Confirmación explícita antes del envío.
- Adaptadores ATS únicamente cuando estén permitidos y probados.
- `AUTO_APPLY` permanece desactivado hasta una decisión posterior.

## 8. Riesgos

| Riesgo | Mitigación inicial |
| --- | --- |
| Datos incompletos o duplicados | Normalización, claves de idempotencia y procedencia |
| Source no permitido | Lista de fuentes revisadas y adaptador explícito |
| Match incorrecto del modelo | Evidencia, campos desconocidos, validación y revisión humana |
| CV con afirmaciones no respaldadas | Generador limitado a afirmaciones verificadas |
| Exposición de datos privados | Separación de PII, minimización y `.gitignore` |
| Dependencia de un LLM | Puerto de análisis intercambiable y outputs versionados |
| Acción irreversible por error | No implementar submit en Phase 1; confirmation token en fases futuras |

## 9. Decisiones diferidas

Se dejan explícitamente para fases posteriores, sin ampliar el alcance actual:

- Fuente inicial de producción.
- Gestor de paquetes y framework de ejecución.
- Algoritmo exacto de scoring.
- Modelo de IA concreto.
- Generación de PDF y plantilla de CV.
- Proveedor de automatización de navegador.
- ATS y canales de notificación.

Estas decisiones solo se tomarán cuando exista un contrato, datos de prueba y una necesidad demostrada por la vertical actual.
