# ADR-002: MCP como frontera del adaptador de entrada

- **Estado:** Accepted
- **Fecha:** 2026-09-23
- **Ámbito:** Phase 0

## Contexto

OpenCode V2 puede conectarse a servidores MCP locales o remotos. El proyecto necesita que el agente pueda operar el núcleo sin conocer detalles de base de datos, fuentes o políticas. Al mismo tiempo, un servidor MCP no debe convertirse en un segundo núcleo de negocio.

## Decisión

El servidor `job-hunter-mcp` será un adaptador local de stdio que:

1. Valida el input según schemas versionados.
2. Traduce la llamada a un caso de uso de Application Core.
3. Devuelve un resultado estructurado y errores normalizados.
4. Añade correlación de sesión únicamente como metadata operacional.
5. Aplica límites de entrada, paginación y timeout.

OpenCode no ejecutará SQL, políticas ni cálculos de matching directamente.

La configuración futura usará la forma de OpenCode V2:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "job-hunter": {
        "type": "local",
        "command": ["node", "apps/job-hunter-mcp/dist/index.js"],
        "cwd": "."
      }
    }
  }
}
```

Los agentes se descubrirán desde `.opencode/agents/*.md` cuando se implemente esa capa. Sus permisos serán explícitos y mínimos.

## Contrato de herramientas

Cada tool tendrá:

- nombre estable y versionado;
- schema JSON de entrada y salida;
- errores de dominio permitidos;
- autorización y efectos secundarios documentados;
- estrategia de idempotencia cuando escriba.

Ejemplo conceptual:

```text
jobs.discover(criteria, runId)
jobs.get(jobId)
jobs.analyze(jobId, analyzerVersion)
matches.assess(jobId, candidateSnapshotId)
decisions.evaluate(matchId, policyVersion)
```

Los nombres efectivos pueden recibir el prefijo del servidor que OpenCode normaliza. La documentación del servidor publicará esos nombres.

## Consecuencias

### Positivas

- OpenCode puede cambiar sin reescribir el core.
- El core puede ejecutarse con fixtures o CLI sin MCP.
- Los efectos secundarios quedan visibles en un único lugar.
- Es posible testear traductores y contratos sin un modelo.

### Negativas

- Hay una capa adicional de schemas y traducción.
- Los errores MCP no deben exponer detalles internos.
- El versionado de tools debe mantenerse cuidadosamente.

## Alternativas consideradas

- **Plugins de OpenCode para toda la lógica:** rechazados porque acoplan el dominio a un runtime de agente.
- **Llamar PostgreSQL desde prompts:** rechazado por seguridad y falta de garantías.
- **Un servidor MCP por microservicio:** rechazado antes de extraer servicios.
