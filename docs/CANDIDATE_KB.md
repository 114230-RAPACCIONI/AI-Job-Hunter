# Candidate Knowledge Base

**Estado:** Baseline de Phase 0  
**Decisión relacionada:** [ADR-003](adr/ADR-003-candidate-knowledge-base.md)

## 1. Propósito

La Candidate Knowledge Base (CKB) es la fuente de información que el sistema cree que refleja la experiencia real de la persona candidata. Es editable por el usuario y versionable; los documentos generados para una oferta son artefactos derivados, no una segunda fuente de verdad.

## 2. Estructura inicial

```text
candidate/
├── profile.md
├── experience/
│   └── <position>-<company>.md
├── projects/
│   └── <project>.md
├── skills.md
├── education.md
├── documents/
│   └── <approved-document>.pdf
└── .private/                 # opcional, ignorado por Git
```

`candidate/cv/` puede añadirse más adelante para plantillas o CV aprobado. No se usa como nombre de una salida generada por cada postulación.

## 3. Responsabilidades por archivo

### `profile.md`

- Nombre profesional y ubicación general.
- Roles objetivo.
- Resumen profesional.
- Preferencias de trabajo y restricciones.
- Idiomas.
- Consentimiento de uso de los datos para generar documentos.

No debe contener contraseñas, tokens, cookies ni identificadores de sesión.

### `experience/`

Un archivo por experiencia relevante. Cada entrada debe indicar:

- empresa, cargo y fechas.
- contexto y responsabilidades.
- tecnologías usadas.
- resultados verificables, con unidades y periodo.
- evidencia o referencia a un proyecto.
- nivel de certeza o visibilidad.

### `projects/`

Un archivo por proyecto. Distingue entre trabajo real, proyecto personal, contribución y experimento. La CKB debe evitar presentar un prototipo como producción.

### `skills.md`

Habilidades agrupadas por categoría. Cada habilidad debe indicar nivel y experiencia asociada cuando sea posible. El sistema no debe convertir una mención incidental en una competencia declarada.

### `education.md`

Educación, certificaciones y formación. Se conservan fechas e instituciones verificables.

### `documents/`

Solo documentos aprobados por la persona candidata. Los archivos se versionan si contienen datos que deben conservarse; los datos muy sensibles pueden permanecer fuera del repositorio y referenciarse por ruta local.

## 4. Formato y evidencia

La primera versión es Markdown con secciones controladas y frontmatter opcional:

```yaml
---
id: experience-company-role
type: experience
version: 1
updatedAt: YYYY-MM-DD
visibility: private
---
```

Cada afirmación relevante debe tener una `evidenceRef` que apunte a un archivo y sección. La forma exacta del parser se definirá junto con el primer adaptador, pero el contrato conceptual es obligatorio desde ahora.

Tipos de evidencia:

- `profile`.
- `experience`.
- `project`.
- `document`.
- `user-confirmed`.
- `external-verification`, únicamente cuando exista autorización y fuente.

Una salida LLM puede resumir o seleccionar evidencia, pero no puede crear una nueva afirmación sin referencia.

## 5. Versionado y snapshots

- Cada cambio relevante de la CKB incrementa una versión.
- Un match guarda el `candidateProfileVersion` y un hash de contenido.
- Un análisis pasado se interpreta contra el snapshot que utilizó, no contra la versión actual.
- Los documentos personalizados se guardan en `applications/<application-id>/` cuando esa fase exista.
- La generación nunca sobrescribe `profile.md`, `experience/`, `projects/` o `skills.md`.

## 6. Separación de datos

La CKB contiene dos clases de información:

1. **Datos profesionales:** pueden ser usados por el análisis y por documentos autorizados.
2. **Datos privados:** email, teléfono, dirección, identificadores y tokens; no se envían por defecto a un proveedor de modelos.

La política de redacción se implementará antes de conectar un modelo externo. El usuario debe poder revisar qué datos salen del Mac.

## 7. Protecciones contra afirmaciones falsas

- No inventar empleadores, fechas, títulos, tecnologías o métricas.
- No transformar una habilidad en experiencia si no existe evidencia.
- No ocultar una brecha relevante; marcarla como `missing` o `unknown`.
- No afirmar que un proyecto personal es producción.
- No generar una afirmación de elegibilidad que el candidato no haya confirmado.
- Marcar el documento final como `DRAFT` hasta que la persona lo apruebe.

## 8. Criterios de calidad

Una Candidate Knowledge Base está lista para matching cuando:

- tiene una versión identificable.
- los roles objetivo están explícitos.
- las experiencias principales tienen fechas y resultados trazables.
- las habilidades relevantes están conectadas a evidencia.
- los datos privados están marcados para redacción.
- el usuario ha revisado las afirmaciones que pueden aparecer en un CV.

No se exige que la CKB contenga todos los datos de una oferta; las ausencias se expresan explícitamente.
