# Política de automatización

**Estado:** Baseline de Phase 0  
**Decisión relacionada:** [ADR-004](adr/ADR-004-automation-policy.md)

## 1. Principio

La automatización sirve para reducir trabajo repetitivo; no para quitarle a la persona candidata la decisión sobre su carrera. El sistema debe ser observable, reversible cuando sea posible y explícito cuando una acción sea irreversible.

Esta política se aplica en código, configuración y permisos. Las instrucciones del modelo no pueden relajarla.

## 2. Política por fase

### Permitido en Phase 0

- Documentar arquitectura, contratos y políticas.
- Usar ofertas de prueba, archivos aportados por el usuario o datos simulados.
- Definir schemas y casos de uso sin ejecutar acciones externas.

### Permitido en Phase 1

- Consultar una fuente autorizada o una fuente cuya política de uso haya sido revisada.
- Descubrir, normalizar, persistir, analizar, comparar y decidir ofertas.
- Guardar datos y auditoría en PostgreSQL.
- Presentar resultados a OpenCode mediante MCP.

### Fuera de la primera vertical

- Inicio de sesión automatizado en servicios de empleo.
- Scraping de páginas que prohíban bots o acceso no autorizado.
- Bypass de CAPTCHA, controles anti-bot o límites de tasa.
- Completado o envío automático de formularios.
- Envío de mensajes, postulaciones o conexiones en nombre del usuario.
- Uso de credenciales, cookies o sesiones guardadas en el repositorio.

## 3. LinkedIn

El proyecto no implementará login, extracción automatizada, búsqueda masiva ni postulación automatizada en LinkedIn. La persona puede pegar manualmente una URL o una descripción de una oferta, y el sistema puede analizar esos datos si hacerlo es compatible con la política de la fuente.

Esta restricción es una decisión de producto e ingeniería, no una afirmación de que todas las formas de consulta manual sean idénticas. El responsable del proyecto debe revisar los términos y condiciones vigentes de cada fuente antes de añadir un adaptador.

## 4. Matriz de acciones

| Acción | Estado | Regla |
| --- | --- | --- |
| Leer un archivo de oferta | Permitido | Validar origen y guardar procedencia. |
| Consultar una API o feed autorizado | Permitido | Respetar autenticación, rate limits y condiciones. |
| Normalizar una oferta | Permitido | Registrar versión del adaptador. |
| Analizar requisitos | Permitido con validación | Guardar evidencia y campos desconocidos. |
| Guardar una oferta | Permitido | Idempotencia y trazabilidad. |
| Recomendar una acción | Permitido | No implica autorización para enviar. |
| Abrir una página para la persona | Permitido, assistido | La persona conserva la interacción crítica. |
| Completar datos de una postulación | Fuera de Phase 1 | Solo con adaptador y política específica. |
| Enviar una postulación | Bloqueado por defecto | Requiere confirmación explícita. |
| Enviar varias postulaciones sin revisión | Prohibido | No será una capacidad del MVP. |
| Usar una sesión autenticada de LinkedIn desde un bot | Prohibido | No se implementará. |

## 5. Confirmación humana

Cuando exista una etapa de postulación, se separarán al menos estas operaciones:

```text
prepare
  → inspect
  → confirm
  → submit
```

- `prepare` no envía nada.
- `inspect` muestra la oferta, los campos y los documentos que se utilizarán.
- `confirm` requiere una acción explícita de la persona candidata.
- `submit` solo puede ejecutarse después de una confirmación vigente.

Una confirmación debe estar ligada a un `applicationId`, una versión de documentos, un hash de la oferta, un adaptador y una política. Si cambia cualquiera de esos elementos, la confirmación debe invalidarse.

## 6. `AUTO_APPLY`

`AUTO_APPLY` existe en el modelo para dejar explícita una transición futura, pero está deshabilitado en Phase 1.

Si alguna vez se habilita, la decisión deberá ser explícita y tener, como mínimo:

- lista permitida de fuentes y dominios.
- máximo de postulaciones por ejecución.
- presupuesto y límites de tasa.
- prohibiciones de enviar si cambian campos relevantes.
- aprobación humana previa o una política formal revisada por separado.
- kill switch local.
- logs y registro de auditoría reversible.
- separación entre credenciales, datos del candidato y lógica de negocio.

No se habilita implícitamente por una alta puntuación de match.

## 7. Datos y secretos

- Las credenciales se almacenan en el gestor de secretos o en variables de entorno, nunca en Git.
- Los logs deben omitir tokens, cookies, contraseñas, emails y documentos completos cuando no sean necesarios.
- El modelo recibe solo los campos necesarios para analizar una oferta o comparar evidencia.
- El sistema debe indicar si un dato fue enviado a un proveedor externo.
- Los datos privados de la Candidate Knowledge Base deben estar fuera del contexto compartido por defecto.

## 8. Auditoría mínima

Toda acción relevante debe registrar:

- `runId` y timestamp.
- actor (`user`, `agent` o `system`).
- fuente y versión del adaptador.
- versión de la política.
- resultado y error normalizado.
- correlation ID de OpenCode cuando corresponda.

La auditoría debe permitir saber qué ocurrió sin exponer secretos ni reproducir indiscriminadamente la información privada.

## 9. Cumplimiento verificable

La política se traducirá en:

- feature flags para acciones sensibles.
- permisos OpenCode con acciones `ask` o `deny`.
- barreras en Application Core.
- tests que intenten bloquear el envío en Phase 1.
- revisión de adaptadores antes de habilitarlos.

Un prompt que diga “hazlo automáticamente” no es una autorización técnica.
