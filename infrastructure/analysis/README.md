# Analysis adapters

`FixtureJobAnalyzer` es el primer analizador determinista. Extrae reglas técnicas y seniors desde el texto normalizado, conserva evidencia por span y marca unknowns.

No usa un modelo de IA. Un adaptador LLM futuro implementará el mismo port `JobAnalyzer` y deberá conservar provenance, evidencia y validación de salida.
