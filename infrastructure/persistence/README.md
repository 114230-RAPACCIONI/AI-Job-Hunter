# Persistence

Aquí viven el adapter de PostgreSQL, las migraciones y las implementaciones de persistencia.

Actualmente implementados:

- `migrations/001_initial_core.sql`, `migrations/002_job_analyses.sql` y `migrations/003_match_assessments.sql`.
- `PostgresJobRepository` con upsert idempotente y versiones de contenido.
- `PostgresJobAnalysisRepository` con historial de análisis.
- `PostgresMatchAssessmentRepository` con historial de matches.
- `PostgresAuditLog`.
- `scripts/migrate.ts`, ejecutable con `npm run db:migrate`.

La migración requiere `DATABASE_URL`. El proyecto incluye `compose.yaml` y un test de integración que usa una `sourceId` aislada y limpia sus propios datos al finalizar. Los tests unitarios no abren conexión a PostgreSQL.