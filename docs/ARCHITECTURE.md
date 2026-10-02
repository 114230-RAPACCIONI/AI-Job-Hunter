# Arquitectura

**Estado:** Phase 1 — Core foundation en curso  
**Decisión relacionada:** [ADR-001](adr/ADR-001-project-architecture.md)

## 1. Principios

1. **El dominio no depende de la interfaz.** MCP, OpenCode, PostgreSQL, fuentes externas y modelos son adaptadores.
2. **OpenCode orquesta, no decide la arquitectura.** El agente solicita operaciones; las políticas del núcleo producen las decisiones.
3. **MCP es una frontera fina.** El servidor traduce protocolos y valida contratos, pero no implementa reglas de negocio.
4. **La IA aporta análisis, no verdad.** Toda afirmación sobre el candidato debe conservar evidencia y no puede inventar experiencia.
5. **Las acciones irreversibles requieren una política explícita.** La Phase 1 no tiene envío.
6. **La trazabilidad es parte del modelo.** No se considera éxito una respuesta no persistida.

## 2. Contexto del sistema

```mermaid
flowchart TD
    User[Persona candidata] --> OC[OpenCode]
    OC -->|MCP local stdio| MCP[JobHunter MCP]
    MCP --> APP[Application Core]
    APP --> DOM[Domain + Policies]
    APP --> PORTS[Ports]
    PORTS --> PG[(PostgreSQL)]
    PORTS --> SOURCES[Job Sources]
    PORTS --> AI[Analysis Provider]
    SOURCES -. política de uso .-> COMPLIANCE[Compliance Policy]
    APP --> AUDIT[Audit + Execution Log]
```

El sistema se ejecuta localmente en el Mac. La posibilidad de mover una parte a un proceso remoto no cambia los contratos del núcleo.

## 3. Capas y módulos

La estructura física prevista es:

```text
AI-Job-Hunter/
├── apps/
│   └── job-hunter-mcp/        # entrada MCP y composición de casos de uso
├── core/
│   ├── domain/                # entidades, value objects, invariantes y políticas puras
│   ├── application/           # casos de uso y orquestación
│   └── ports/                 # interfaces hacia infraestructura y proveedores
├── infrastructure/
│   ├── persistence/           # PostgreSQL y migraciones
│   ├── job-sources/           # adaptadores de fuentes permitidas
│   ├── analysis/              # analizadores deterministas y futuro LLM
│   ├── candidate/             # snapshots y adaptadores de CKB
│   ├── matching/              # matching determinista y adaptadores futuros
│   ├── ats/                   # integración futura; fuera de Phase 1
│   ├── browser/               # interacción assistida futura
│   └── notifications/         # notificación futura
├── candidate/                 # Knowledge Base editada por la persona
├── config/                    # políticas, umbrales y feature flags
├── docs/
├── tests/
├── scripts/
├── package.json
└── .env.example
```

La estructura base ya está creada. Los directorios de infraestructura que todavía no tengan adaptador se mantienen como límites documentados y se completarán únicamente cuando exista un caso de uso que los necesite.

## 4. Reglas de dependencia

```text
apps/job-hunter-mcp
        │       (solo interfaces y casos de uso)
        ▼
core/application ───────► core/ports
        │                       ▲
        ▼                       │
core/domain ───────────────────┘

infrastructure ───────────► core/ports + core/domain
```

- `core/domain` no importa PostgreSQL, MCP, OpenCode, browser ni SDK de modelos.
- `core/application` coordina casos de uso y transactions mediante ports.
- `core/ports` define contratos, no implementaciones.
- `infrastructure` implementa los ports y traduce tipos externos a tipos del dominio.
- `apps/job-hunter-mcp` compone la aplicación y expone herramientas; no accede a tablas de DB directamente.
- Los archivos de `candidate` son entrada versionada, no una tabla de Base de datos.

### Contratos conceptuales de ports

Los nombres siguientes son el contrato inicial; su implementación TypeScript inicial está en `core/ports/index.ts`:

```ts
interface JobSource {
  readonly sourceId: string;
  discover(criteria: DiscoveryCriteria): Promise<readonly SourceRecord[]>;
}

interface JobNormalizer {
  normalize(record: SourceRecord): Promise<NormalizedJob>;
}

interface JobRepository {
  upsert(job: NormalizedJob): Promise<Job>;
  findById(id: JobId): Promise<Job | null>;
  findByIdentity(identity: JobIdentity): Promise<Job | null>;
  markAnalyzed(id: JobId, analyzedAt: IsoDateTime): Promise<void>;
  markMatched(id: JobId, matchedAt: IsoDateTime): Promise<void>;
}

interface JobAnalyzer {
  analyze(job: Job, options: AnalysisOptions): Promise<JobAnalysis>;
}

interface JobAnalysisRepository {
  save(analysis: JobAnalysis): Promise<JobAnalysis>;
  findLatestByJobId(jobId: JobId): Promise<JobAnalysis | null>;
}

interface CandidateKnowledgeBase {
  createSnapshot(): Promise<CandidateSnapshot>;
}

interface MatchEvaluator {
  evaluate(
    analysis: JobAnalysis,
    candidate: CandidateSnapshot,
    options: MatchOptions,
  ): Promise<MatchAssessment>;
}

interface MatchAssessmentRepository {
  save(assessment: MatchAssessment): Promise<MatchAssessment>;
  findLatestByJobId(jobId: JobId): Promise<MatchAssessment | null>;
}

interface DecisionEngine {
  evaluate(input: EvaluateDecisionInput): Decision;
}

interface AuditLog {
  append(event: AuditEvent): Promise<void>;
}
```

`JobAnalyzer` y `MatchEvaluator` pueden estar apoyados por IA, pero sus resultados se validan contra schemas y conservan procedencia. Los adaptadores activos son `FixtureJobAnalyzer` y `FixtureMatchEvaluator`, ambos deterministas y sin modelo. `DecisionEngine` es una función de política determinista: no llama a un LLM ni realiza efectos externos.

## 5. Frontera MCP

OpenCode V2 se conecta mediante un servidor MCP local. La configuración activa está en `opencode.jsonc`; el servidor usa stdio, valida la tool y delega el caso de uso al Application Core:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "job-hunter": {
        "type": "local",
        "command": ["node", "dist/apps/job-hunter-mcp/src/index.js"],
        "cwd": ".",
        "environment": {
          "DATABASE_URL": "{env:DATABASE_URL}"
        },
        "disabled": false
      }
    }
  }
}
```

La primera tool publicada es `discover_jobs`. El nombre que OpenCode expone puede normalizarse con el prefijo del servidor; las especificaciones deben documentar el nombre efectivo.

### Responsabilidades del adaptador MCP

- Recibir y validar JSON según schemas versionados.
- Resolver identidad de sesión únicamente para correlación, nunca como autorización.
- Invocar un caso de uso del Application Core.
- Mapear errores de dominio a errores MCP estables.
- Aplicar límites de paginación, tiempo y tamaño.
- Registrar la operación en la auditoría.

### Responsabilidades prohibidas del adaptador MCP

- Calcular el match directamente en el tool handler.
- Consultar o escribir SQL directamente.
- Inventar reglas de política.
- Ocultar una decisión del Decision Engine.
- Ejecutar navegación automatizada, scraping o envío en la primera vertical.

## 6. Agentes OpenCode

Los agentes serán perfiles de proyecto en `.opencode/agents/`, no capas de negocio. Cada agente tendrá permisos mínimos y una instrucción para invocar herramientas en lugar de modificar directamente el dominio.

| Agente conceptual | Responsabilidad | Límite |
| --- | --- | --- |
| `job-hunter-orchestrator` | Interpretar la intención del usuario y coordinar casos de uso | No decide el resultado de negocio |
| `job-analyst` | Solicitar análisis estructurado y presentarlo | No agrega requisitos no respaldados |
| `candidate-matcher` | Presentar el match y sus evidencias | No inventa experiencia |
| `reviewer` | Revisar documentación, cambios y políticas | Puede ser read-only durante bootstrap |

Los permisos se configuran por acción y recurso. Las operaciones irreversibles, si aparecen en una fase posterior, deben quedar en `ask` o `deny` por defecto.

## 7. Flujo de la primera vertical

```mermaid
sequenceDiagram
    participant O as OpenCode
    participant M as MCP adapter
    participant A as Application service
    participant S as Source adapter
    participant P as PostgreSQL
    participant L as Analysis provider
    participant C as Candidate KB adapter
    participant D as Decision engine

    O->>M: discoverJobs(criteria)
    M->>A: execute discovery
    A->>S: fetch permitted records
    S-->>A: raw source records
    A->>A: normalize + deduplicate
    A->>P: upsert jobs
    A->>L: analyze(job)
    L-->>A: validated JobAnalysis
    A->>C: load immutable candidate snapshot
    A->>A: assess match
    A->>D: evaluate policy
    D-->>A: Decision
    A->>P: persist analysis, match, decision, audit
    A-->>M: result
    M-->>O: structured result
```

## 8. Consistencia e idempotencia

- Cada operación de discovery recibe un `runId` único.
- La identidad de una oferta combina `sourceId` y el identificador nativo de la fuente.
- La URL canónica y el hash de contenido se conservan para detección de cambios y duplicados.
- Reintentar una operación debe devolver el mismo resultado operativo o un conflicto explícito, nunca duplicar silenciosamente.
- Análisis y match llevan versión de modelo/política y timestamp.
- Las transacciones de persistencia son atómicas por caso de uso.

## 9. Seguridad, privacidad y observabilidad

- Los secretos se resuelven desde el entorno; nunca se escriben en JSON, logs o documentación.
- La Candidate Knowledge Base se separa de los artefactos generados por postulación.
- Los logs no contienen CV completos, emails, tokens, cookies ni descripciones sensibles cuando no sean necesarios.
- Cada run, caso de uso, decisión y error relevante tiene un correlation ID.
- La auditoría registra qué actor, política y versión produjeron cada decisión, sin secretos ni prompts completos.

## 10. Estrategia de pruebas

- **Unitarias:** value objects, normalización, invariantes y Decision Engine.
- **De contrato:** schemas MCP, ports de fuentes y adaptadores de persistencia.
- **Integración:** PostgreSQL, migración y una fuente de prueba.
- **End-to-end de la vertical:** discovery hasta decisión, con output validado.
- **Policy tests:** `AUTO_APPLY` no puede ejecutarse en Phase 1; una acción externa irreversible no se invoca desde discovery.
- **Golden fixtures:** ofertas de prueba conocidas para detectar regresiones de normalización y matching.

## 11. Siguiente entrega

El scaffolding base, la configuración TypeScript, los contratos iniciales, la fuente manual, su normalizador, las migraciones PostgreSQL, los repositorios de jobs/análisis/matches, el analizador y matcher deterministas, la orquestación de discovery/análisis/matching, las tools MCP y los tests de integración ya están implementados. La siguiente entrega debe completar la primera vertical en este orden:

1. Persistir `Decision` y exponer `evaluate_decision` por MCP.
2. Incorporar la Candidate Knowledge Base real con redacción.
3. Añadir un adaptador de análisis LLM opcional.
4. Validar el flujo completo con fixtures y tests de integración.
