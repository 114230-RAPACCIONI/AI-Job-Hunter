# Core

Esta carpeta contiene el núcleo independiente de OpenCode, MCP, PostgreSQL y proveedores de modelos.

- `domain/`: contratos, invariantes y políticas puras.
- `application/`: casos de uso y orquestación.
- `ports/`: interfaces que implementará la infraestructura.

Las dependencias apuntan hacia `domain`; el dominio no importa infraestructura.
