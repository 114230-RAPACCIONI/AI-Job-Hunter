# Job sources

Aquí viven los adapters de fuentes permitidas y la fuente fake/manual de desarrollo.

Actualmente implementados:

- `ManualJobSource`: recibe registros locales y aplica filtros de discovery.
- `ManualJobNormalizer`: convierte el payload manual a `NormalizedJob`.
- `fixtures/manual-jobs.ts`: ofertas ficticias para tests.

Cada adapter debe declarar su procedencia, política de uso, versión de normalización y estrategia de deduplicación. LinkedIn no se integra automáticamente.