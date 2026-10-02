# ADR-001: Arquitectura modular con núcleo convencional

- **Estado:** Accepted
- **Fecha:** 2026-09-23
- **Ámbito:** Phase 0

## Contexto

El sistema debe combinar OpenCode, análisis asistido por IA, fuentes de empleo, PostgreSQL y futuras integraciones. También necesita decisiones testeables, trazables y políticas que no dependan de que un modelo produzca la respuesta correcta.

Un agente que contiene toda la lógica sería difícil de probar, reutilizar y auditar. Por otro lado, separar cada parte en microservicios desde el inicio añadiría infraestructura sin resolver el problema principal.

## Decisión

Adoptamos una arquitectura modular monolítica con límites explícitos:

```text
OpenCode (agent layer)
        ↓ MCP
JobHunter MCP adapter
        ↓
Application Core
        ↓
Domain + Policies
        ↓
Ports → Infrastructure
```

- TypeScript y Node.js serán el runtime de implementación.
- PostgreSQL será la persistencia de la primera vertical.
- El dominio no depende de frameworks ni de proveedores externos.
- La infraestructura implementa ports.
- El servidor MCP es un adaptador de entrada delgado.
- Los agentes OpenCode son perfiles de orquestación, no servicios de dominio.

## Consecuencias

### Positivas

- El flujo crítico se puede probar sin LLM, browser ni OpenCode.
- Se puede cambiar el modelo, la fuente o el transporte MCP sin reescribir el dominio.
- La primera entrega tiene menos infraestructura que una arquitectura distribuida.
- Las políticas pueden bloquear acciones antes de que lleguen a un adaptador.

### Negativas

- En el corto plazo hay que mantener límites de módulos dentro de un solo proceso.
- Un monolito modular puede crecer si no se vigilan las dependencias.
- La ejecución local implica que el usuario gestione PostgreSQL y sus migraciones.

## Alternativas consideradas

- **Agente OpenCode como núcleo:** rechazado por falta de garantías, testabilidad y portabilidad.
- **Microservicios desde el inicio:** rechazado por coste operativo y complejidad prematura.
- **Scripts sueltos sin dominio:** rechazado por poca trazabilidad y difícil evolución.

## Reglas de cumplimiento

- Ningún archivo de `core/domain` importa SDK de OpenCode, MCP, PostgreSQL o proveedores de modelos.
- Ningún handler MCP accede a SQL directamente.
- Toda decisión tiene una versión de la política.
