# AI Job Hunter

Sistema local para descubrir, normalizar, analizar y evaluar oportunidades laborales contra una base de conocimiento del candidato.

## Estado

**Phase 0 — Foundation completada**

**Phase 1 — Core foundation en curso**

La estructura base, los contratos del dominio, los ports, el Decision Engine inicial, la fuente manual, su normalizador, los fixtures de discovery, las migraciones PostgreSQL, los repositorios de jobs/análisis/matches, los analizadores/matchers deterministas, la orquestación de `DiscoverJobs`/`AnalyzeJob`/`MatchJob` y las tools MCP `discover_jobs`, `analyze_job` y `match_job` ya están implementados y probados. Todavía no se conectan el análisis por IA, la Candidate Knowledge Base real, la decisión por MCP, la automatización de postulaciones ni las fuentes externas.

## Objetivo de la primera vertical

```text
Job Source
    ↓
Discovery
    ↓
Normalization
    ↓
PostgreSQL
    ↓
Analysis
    ↓
Candidate Matching
    ↓
Decision Engine
```

Las decisiones iniciales son:

- `IGNORE`: la oportunidad no cumple el perfil o debe descartarse.
- `SAVE`: se conserva para seguimiento.
- `HUMAN_REVIEW`: requiere revisión manual.
- `AUTO_APPLY`: queda definido para una fase posterior, pero está deshabilitado en esta vertical.

## Alcance

Incluido en el alcance acordado:

- Descubrimiento desde fuentes autorizadas o permitidas.
- Normalización y persistencia de ofertas.
- Análisis estructurado de cada oferta.
- Matching contra la Candidate Knowledge Base.
- Motor de decisión con políticas explícitas y trazables.
- Preparación posterior de postulaciones con aprobación humana.

Fuera del alcance inicial:

- Login, scraping o envío automatizado en LinkedIn.
- Autonomía para enviar postulaciones sin confirmación.
- Acceso a credenciales de cuentas de terceros.
- ATS, navegador, notificaciones, scraping masivo y generación de CV como dependencias de la primera vertical.
- Inventar experiencia, resultados, títulos o habilidades del candidato.

## Arquitectura

```text
OpenCode / AI Agent Layer
            │
            ▼
       MCP Adapter
            │
            ▼
  JobHunter Application Core
            │
            ▼
   Domain + Ports + Policies
            │
            ▼
 Infrastructure (PostgreSQL, fuentes, IA, etc.)
```

OpenCode orquesta herramientas. La lógica de negocio, las políticas y las decisiones permanecen en el núcleo, fuera del prompt y del servidor MCP.

## Comandos

```sh
npm install
npm run typecheck
npm test
npm run build
npm run db:migrate
```

El servidor MCP está habilitado en `opencode.jsonc` y publica `discover_jobs`, `analyze_job` y `match_job`. Todavía no publica decisiones ni acciones de postulación.

## PostgreSQL local

El proyecto incluye `compose.yaml` para usar PostgreSQL 16 en Docker. El puerto predeterminado del proyecto es `5433` para no interferir con otros servicios locales.

```sh
npm run db:up
# En una instalación nueva:
# cp .env.example .env
npm run db:migrate
npm run test:integration
opencode mcp list
```

Para detener solo el contenedor de este proyecto:

```sh
npm run db:down
```

Las credenciales de `compose.yaml` son únicamente para desarrollo local.

## Documentación

- [Propuesta y alcance del proyecto](docs/PROJECT.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Modelo de dominio](docs/DOMAIN.md)
- [Política de automatización](docs/AUTOMATION_POLICY.md)
- [Candidate Knowledge Base](docs/CANDIDATE_KB.md)
- [Flujo de postulación](docs/APPLICATION_FLOW.md)
- [ADRs](docs/adr/)

## Dirección técnica

- TypeScript sobre Node.js para el núcleo y el adaptador MCP.
- npm como gestor de paquetes y scripts reproducibles.
- PostgreSQL como persistencia de la primera vertical; la migración y el adapter de `JobRepository` ya están preparados.
- MCP local mediante stdio como frontera entre OpenCode y el sistema; actualmente deshabilitado.
- Diseño modular monolítico, con límites explícitos para poder extraer servicios más adelante.

## Seguridad y datos

El repositorio no debe contener credenciales, cookies, tokens ni datos privados del candidato. La Candidate Knowledge Base se mantiene local y las políticas de acceso y visibilidad se detallan en [CANDIDATE_KB.md](docs/CANDIDATE_KB.md).
