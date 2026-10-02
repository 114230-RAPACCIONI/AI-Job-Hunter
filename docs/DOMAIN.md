# Modelo de dominio

**Estado:** Baseline de Phase 0  
**Decisión relacionada:** [ADR-001](adr/ADR-001-project-architecture.md)

## 1. Contexto limitado

El contexto `JobHunter Core` responde tres preguntas:

1. ¿Qué ofertas conocemos y cómo se normalizan?
2. ¿Cómo se relacionan esas ofertas con la información verificable del candidato?
3. ¿Qué acción debe tomar el sistema según la política vigente?

La postulación es un contexto posterior. En esta fase, `Application` solo se considera como una extensión futura y no se persiste como parte de la vertical.

## 2. Lenguaje ubicuo

| Término | Significado |
| --- | --- |
| **Job source** | Fuente externa que aporta ofertas. |
| **Source record** | Registro tal como lo entrega una fuente. |
| **Normalized job** | Representación interna estable de una oferta. |
| **Job analysis** | Requisitos y atributos extraídos de una oferta, con evidencia. |
| **Candidate snapshot** | Versión inmutable de la Candidate Knowledge Base usada en un análisis. |
| **Match assessment** | Evaluación estructurada entre oferta y candidato. |
| **Decision** | Resultado de aplicar políticas a un match. |
| **Policy version** | Versión de las reglas que produjo una decisión. |
| **Run** | Ejecución trazable de discovery/análisis. |
| **Human review** | Estado que exige intervención de la persona candidata. |

## 3. Entidades y value objects

### `Job`

Identidad interna de una oferta.

Campos conceptuales:

- `id`: UUID interno.
- `sourceId`: identificador del adaptador de origen.
- `externalId`: identificador nativo de la fuente.
- `canonicalUrl`: URL canónica, si existe.
- `title`, `company`, `location`, `remotePolicy`, `employmentType`.
- `descriptionRaw` y `rawContentRef`.
- `compensation` cuando sea verificable.
- `postedAt`, `expiresAt`, `discoveredAt`.
- `contentHash`, `sourceUpdatedAt`, `status`.
- `provenance`: qué adaptador y qué versión normalizaron el registro.

Identidad y deduplicación:

```text
JobIdentity = sourceId + externalId
```

Si la fuente no tiene un ID estable, se genera una estrategia explícita de fingerprint y se conserva como `deduplicationKey`; nunca se deduplica solo por el título.

### `JobAnalysis`

Análisis de una versión concreta de `Job`.

- `jobId` y `jobContentHash`.
- `requirements`: skill, technology, experience, language y education con importancia.
- `responsibilities`.
- `seniority`, `locationConstraints`, `compensationRequirements`.
- `evidenceSpans`: fragmentos de origen que sustentan cada elemento.
- `unknowns`.
- `analyzerVersion`, `modelProvider`, `createdAt`.

Un requisito sin evidencia puede existir como `unknown`, pero no como afirmación verificable.

### `CandidateSnapshot`

Referencia inmutable a una versión concreta de la Candidate Knowledge Base.

- `candidateProfileVersion`.
- `profileHash`.
- `sourcePath`.
- `createdAt`.
- `redactionProfile`.

Los snapshots permiten que una decisión histórica pueda explicarse aunque el candidato edite su CV después.

### `MatchAssessment`

Resultado de comparar `JobAnalysis` y `CandidateSnapshot`.

- `matchedRequirements`, con `evidenceRefs`.
- `missingRequirements`, sin convertir una ausencia en negación.
- `unknownRequirements`.
- `constraintResults`: ubicación, idioma, seniority, Remote, etc.
- `score`, `confidence`, `scoreBreakdown`.
- `evaluatorVersion`, `createdAt`.

El score es una señal de priorización, no una verdad objetiva ni un sustituto de la decisión humana.

### `Decision`

Resultado del motor de políticas.

- `jobId`, `matchAssessmentId`, `candidateSnapshotId`.
- `outcome`: `IGNORE`, `SAVE`, `HUMAN_REVIEW` o `AUTO_APPLY`.
- `reasons`, cada una con código estable y evidencia.
- `policyVersion`, `createdAt`, `decidedBy`.

Reglas de Phase 1:

- `AUTO_APPLY` está definido pero no habilitado.
- `AUTO_APPLY` no puede ser generado por una política activa en esta fase.
- Una decisión debe poder explicarse sin volver a ejecutar un LLM.

## 4. Estados de una oferta

```text
DISCOVERED
    ↓
NORMALIZED
    ↓
PERSISTED
    ↓
ANALYZED
    ↓
MATCHED
    ↓
DECIDED
```

Los estados son de procesamiento, no de postulación. Un error no debe borrar el registro; se guarda un `lastError` y un nuevo intento queda registrado como ejecución separada.

## 5. Outcomes del Decision Engine

| Outcome | Significado | Acción de Phase 1 |
| --- | --- | --- |
| `IGNORE` | No cumple criterios o no es relevante. | Registrar motivo; no destacar. |
| `SAVE` | Cumple suficientemente y merece seguimiento. | Persistir y mostrar para revisión. |
| `HUMAN_REVIEW` | Match fuerte, ambigüedad o restricción relevante. | Encolar para decisión humana. |
| `AUTO_APPLY` | Reservado para una fase posterior. | Rechazar en esta versión. |

Los umbrales son configuración, no constantes ocultas en el prompt. La política inicial debe poder expresar:

- `minimumSaveScore`.
- `minimumReviewScore`.
- requisitos obligatorios.
- restricciones de ubicación o Remote.
- seniority objetivo.
- reglas de deduplicación.
- reglas de bloqueo.

Los valores concretos se fijarán con fixtures y revisión del usuario antes de activar el sistema.

## 6. Casos de uso iniciales

### `DiscoverJobs`

Entrada: `DiscoveryCriteria` y `sourceId`.  
Salida: `DiscoveryRun` y resumen de registros vistos, aceptados y rechazados.

### `NormalizeJob`

Entrada: `SourceRecord`.  
Salida: `NormalizedJob` y problemas de validación.  
No persiste si el registro no cumple el mínimo del contrato.

### `PersistJob`

Entrada: `NormalizedJob`.  
Salida: `Job` creado o actualizado, con clave idempotente.

### `AnalyzeJob`

Entrada: `Job` y versión de analizador.  
Salida: `JobAnalysis` validada y persistida.

### `AssessCandidateMatch`

Entrada: `JobAnalysis` y `CandidateSnapshot`.  
Salida: `MatchAssessment` con evidencia y puntaje.

### `EvaluateDecision`

Entrada: `MatchAssessment` y `Policy`.  
Salida: una única `Decision` válida o un error de política.

## 7. Invariantes

- Una oferta solo puede pasar a `PERSISTED` después de normalización y validación.
- Un análisis siempre referencia el hash del contenido observado.
- Un match siempre referencia un snapshot del candidato.
- Una decisión siempre referencia un match y una versión de política.
- Un resultado no habilitado por la política no se persiste.
- Los requisitos desconocidos no se convierten en faltantes.
- Las afirmaciones del candidato conservan su referencia de evidencia.
- Las operaciones de discovery son repetibles y trazables.
- El dominio no conoce la existencia de LinkedIn, OpenCode ni un modelo LLM.

## 8. Modelo de persistencia inicial

El modelo lógico inicial comprende:

```text
sources
job_runs
jobs
job_versions
job_analyses
candidate_snapshots
match_assessments
decisions
audit_events
```

`job_versions` conserva el contenido observado para que un análisis pasado pueda explicarse. No se considera parte del MVP una base vectorial: la primera versión se apoya en datos estructurados y evidencia; RAG podrá añadirse solo con una necesidad y una evaluación explícita.
