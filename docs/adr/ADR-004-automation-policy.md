# ADR-004: Automatización con control humano y fuentes permitidas

- **Estado:** Accepted
- **Fecha:** 2026-09-23
- **Ámbito:** Phase 0

## Contexto

El valor del proyecto está en descubrir y evaluar ofertas de forma consistente. La postulación automatizada agrega riesgos de cuentas, spam, envío incorrecto, pérdida de privacidad y acciones irreversibles. LinkedIn también requiere una política de acceso diferente a la de una API o feed autorizado.

## Decisión

La automatización estará limitada a operaciones de bajo riesgo y con trazabilidad:

- discovery desde fuentes permitidas;
- normalización, persistencia, análisis, matching y decisión;
- asistencia local con confirmación de la persona.

El sistema no implementará login, scraping ni envío automatizado en LinkedIn. En general, no se automatizará una acción externa que no tenga autorización y aprobación explícita.

`AUTO_APPLY` queda modelado pero desactivado en la primera vertical. Cualquier fase posterior que habilite envío requerirá una ADR nueva o una actualización explícita de esta decisión.

## Barreras de seguridad

- feature flag `automation.submit` en `false` por defecto;
- permisos OpenCode `ask`/`deny` para herramientas sensibles;
- separación entre `prepare` y `submit`;
- confirmation token ligado a versiones de artefactos;
- kill switch y límites de tasa;
- registro de auditoría sin secretos;
- tests que prueben que Phase 1 no puede enviar.

## Consecuencias

### Positivas

- El proyecto no depende de credenciales ni sesiones de terceros.
- El usuario mantiene la decisión final.
- Es más seguro activar nuevas fuentes por etapas.
- El núcleo puede crecer sin asumir que toda oportunidad sea aplicable.

### Negativas

- El producto no promete maximizar el número de postulaciones.
- La preparación manual puede ser más lenta.
- Se requiere una revisión explícita para cada nueva fuente o acción.

## Alternativas consideradas

- **Auto-apply masivo:** rechazado por riesgo y falta de control.
- **Integración completa de LinkedIn:** rechazado para el alcance actual.
- **Solo análisis y búsqueda manual:** insuficiente para el objetivo de discovery; se mantiene como alternativa permitida.
