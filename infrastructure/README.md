# Infrastructure

Los adaptadores concretos vivirán aquí:

- `persistence/`: PostgreSQL y migraciones.
- `job-sources/`: fuentes permitidas y fixtures de desarrollo.
- `analysis/`: analizadores deterministas y adaptadores futuros de IA.
- `candidate/`: snapshot de candidato ficticio y adaptadores futuros de la CKB.
- `matching/`: matcher determinista y adaptadores futuros de evaluación.
- `ats/`, `browser/` y `notifications/`: integraciones futuras, fuera de la primera vertical.

Esta carpeta no debe contener reglas de negocio.
