# Flujo de postulación

**Estado:** Especificación futura; no forma parte de la primera vertical  
**Decisión relacionada:** [ADR-004](adr/ADR-004-automation-policy.md)

## 1. Alcance

Este documento define el flujo que podrá implementarse después de que el núcleo de descubrimiento, análisis, matching y decisión esté funcionando. No autoriza la implementación de automatización de navegador, scraping ni envío en la fase actual.

## 2. Estados

```text
DISCOVERED
  → ANALYZED
  → MATCHED
  → DECIDED
  → SAVED
  → DOCUMENTS_DRAFTED
  → APPLICATION_PREPARED
  → AWAITING_CONFIRMATION
  → SUBMITTED
```

Estados alternativos:

```text
APPLICATION_PREPARED → EXPIRED
AWAITING_CONFIRMATION → CANCELLED
SUBMITTED → REJECTED | INTERVIEW | OFFER | WITHDRAWN
```

Los estados posteriores a `DECIDED` son conceptuales hasta que exista una decisión de diseño y una revisión de la fuente. Solo una oferta con decisión `SAVE` o una revisión humana aprobada puede entrar al flujo de postulación; una decisión `IGNORE` no continúa.

## 3. Separación entre preparación y envío

El sistema no debe combinar estas operaciones:

1. **Prepare**: recopila oferta, campos, CV y cover letter en un draft.
2. **Inspect**: muestra exactamente qué se enviaría y qué campos quedan sin completar.
3. **Confirm**: la persona candidata autoriza una versión concreta.
4. **Submit**: ejecuta el envío usando esa autorización.
5. **Record**: guarda el resultado devuelto por el adaptador.

Un cambio de URL, oferta, adaptador, campos, documentos o versión de política invalida la confirmación.

## 4. Contrato conceptual de un adaptador

La futura interfaz podría ser:

```text
prepareApplication(jobId, artifactIds, actor) → ApplicationDraft
inspectApplication(applicationId) → ApplicationSnapshot
confirmApplication(applicationId, confirmationToken) → ConfirmedApplication
submitApplication(confirmedApplicationId) → SubmissionResult
getApplicationStatus(applicationId) → ApplicationStatus
```

Estas operaciones no se exponen en Phase 1. El núcleo debe poder rechazar `submitApplication` mediante una feature flag y una política de compilación/configuración, no únicamente mediante un prompt.

## 5. Confirmación

Una confirmación debe contener, como mínimo:

- `applicationId`.
- `jobId` y hash de contenido de la oferta.
- adaptador y versión.
- IDs y hashes de todos los documentos.
- campos normalizados que se enviarán.
- `policyVersion`.
- emisor, timestamp y expiración.
- un token de un solo uso o mecanismo equivalente.

La UI debe mostrar un diff legible entre el draft y lo que se enviará. No se permite un botón genérico de “auto apply” que omita esta inspección.

## 6. Fuentes y adaptadores

Cada adaptador de postulación debe tener:

- revisión de políticas de uso.
- documentación de campos soportados.
- manejo de errores y reintentos.
- límites de tasa.
- pruebas con fixtures.
- auditoría de cada intento.
- procedimiento de kill switch.

El sistema no debe convertir un ATS desconocido en una operación genérica de browser filling.

## 7. LinkedIn y otras fuentes

LinkedIn permanece fuera de la automatización del proyecto. Si una oportunidad llega desde LinkedIn de forma manual, el sistema puede analizar los datos aportados por el usuario, pero no intentará iniciar sesión, buscar, extraer ni enviar nada mediante automatización.

La misma regla aplica a cualquier fuente que no permita el acceso automatizado o para la que no exista autorización suficiente.

## 8. Persistencia futura

`Application` y sus artefactos se almacenarán con:

- vínculo a `Job`, `JobAnalysis`, `MatchAssessment` y `Decision`.
- estado y timestamps.
- adapter/version.
- referencias a documentos inmutables.
- historial de cambios de estado.
- resultado de submission, si existe.
- correlation ID y audit events.

Los CV personalizados y cover letters vivirán fuera de la CKB, bajo el identificador de la aplicación.

## 9. Criterios para habilitar envío

Antes de habilitar cualquier envío se necesita una decisión explícita para:

- fuente y dominio;
- permisos de la persona candidata;
- impacto legal y técnico;
- tratamiento de datos;
- estrategia de credenciales;
- límites de volumen;
- manejo de errores y duplicados;
- auditoría y revocación.

La primera vertical no cumplirá estos criterios porque no incluye envío.
