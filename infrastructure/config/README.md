# Local environment loader

`local-env.ts` carga un `.env` local ignorado por Git para que el servidor MCP y las migraciones funcionen cuando OpenCode ejecuta su servicio en background.

Las variables ya definidas por el proceso tienen prioridad. No se deben guardar credenciales reales en este archivo.
