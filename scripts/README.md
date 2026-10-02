# Scripts

Scripts de desarrollo, fixtures y migraciones.

- `npm run db:up` levanta PostgreSQL 16 con Docker en el puerto predeterminado `5433`.
- `npm run db:migrate` aplica los archivos SQL de `infrastructure/persistence/migrations/`.
- `npm run test:integration` valida los adapters contra `DATABASE_URL`.
- `npm run db:down` detiene únicamente el servicio de este proyecto.
- `DATABASE_URL` puede venir del entorno o de `.env` local; es obligatorio para migraciones y tests de integración. Los tests unitarios no abren conexión.
