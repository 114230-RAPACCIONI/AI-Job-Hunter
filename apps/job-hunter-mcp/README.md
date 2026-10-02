# JobHunter MCP adapter

Esta aplicación es la frontera de entrada para OpenCode.

## Estado

El transporte MCP stdio y la primera tool `discover_jobs` están implementados. La tool `discover_jobs`:

- valida `runId`, `sourceId` y criterios de búsqueda;
- usa `DiscoverJobs` del Application Core;
- normaliza y persiste ofertas en PostgreSQL;
- registra la ejecución en `audit_events`;
- devuelve conteos y `jobIds`.

La tool `analyze_job`:

- valida `runId`, `jobId` UUID y `analyzerVersion`;
- usa `FixtureJobAnalyzer`;
- persiste `JobAnalysis` y marca el job como `ANALYZED`;
- conserva evidencia y unknowns.

La tool `match_job`:

- usa el último análisis persistido;
- carga el snapshot ficticio de candidato;
- usa `FixtureMatchEvaluator`;
- persiste `MatchAssessment` y marca el job como `MATCHED`;
- devuelve score, requisitos cubiertos y faltantes.

Ninguna tool usa un modelo de IA ni envía postulaciones.

## Composición local

El entrypoint usa la fuente manual de fixtures, `PostgresJobRepository`, `PostgresAuditLog` y `SystemClock`. La fuente manual es temporal hasta seleccionar una fuente de producción autorizada.

El proceso carga un `.env` local ignorado por Git. Las variables ya presentes en el proceso tienen prioridad.

## Configuración

El servidor está habilitado en `opencode.jsonc`:

```jsonc
{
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

La aplicación necesita `DATABASE_URL` y la migración `001_initial_core.sql` aplicada. No se habilita ninguna acción irreversible.
