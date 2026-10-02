# ADR-003: Candidate Knowledge Base versionada y basada en evidencia

- **Estado:** Accepted
- **Fecha:** 2026-09-23
- **Ámbito:** Phase 0

## Contexto

El matching y la generación de CV necesitan información estable sobre la experiencia, habilidades, proyectos y preferencias de la persona candidata. Un único CV no contiene necesariamente toda la evidencia necesaria y puede quedar desactualizado.

## Decisión

La Candidate Knowledge Base será la fuente de verdad profesional del candidato y tendrá esta forma inicial:

```text
candidate/
├── profile.md
├── experience/
├── projects/
├── skills.md
├── education.md
└── documents/
```

Cada dato relevante tendrá procedencia o `evidenceRef`. El sistema generará snapshots inmutables para cada evaluación y guardará artefactos personalizados fuera de la CKB.

Las afirmaciones generadas por IA no se consideran nuevas fuentes de verdad. El generador solo puede seleccionar, ordenar o reformular afirmaciones que ya tengan evidencia; las lagunas se marcan como `missing` o `unknown`.

## Consecuencias

### Positivas

- Se puede reconstruir por qué una oferta recibió una determinada puntuación.
- El usuario puede corregir el conocimiento de forma directa y versionada.
- Los CV personalizados no contaminan el CV maestro.
- Se puede aplicar redacción a datos privados.

### Negativas

- El parser y el formato de evidencia deben diseñarse explícitamente.
- El usuario debe mantener sus archivos al día.
- Markdown no ofrece por sí solo una base de datos con restricciones; el adaptador deberá validarlo.

## Alternativas consideradas

- **Usar solo el PDF del CV:** rechazado por falta de granularidad y trazabilidad.
- **Usar únicamente prompts con el CV:** rechazado por riesgo de pérdida de contexto y alucinaciones.
- **Usar una base vectorial desde el inicio:** aplazado; no resuelve por sí sola validación, evidencia ni versionado.
