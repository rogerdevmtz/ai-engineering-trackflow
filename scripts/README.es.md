# Carpeta `scripts`

## Incidencias de TrackFlow

Desde esta carpeta, con Python 3.13 y sin instalar dependencias, ejecutar
`python analyze.py incidents-trackflow.csv`. Admite una ruta alternativa
a un CSV UTF-8 separado por comas. Responder `s` guarda una fila por métrica
en `results.csv` en la carpeta actual y reemplaza la exportación anterior.
Responder `n` termina sin escribir archivos.

La [muestra de prueba](incidents-trackflow.csv) deriva del
[conjunto de 4Geeks](https://github.com/4GeeksAcademy/ai-engineering-syllabus/tree/main/content/contexts/incidents-file-analysis).
Los correos, seguimientos y descripciones se sustituyeron por datos ficticios
conservando los errores de validación y los resultados agregados.
La [API y el panel](../services/api/README.md) utilizan el mismo analizador.

Esta carpeta contiene **scripts auxiliares** del monorepo: automatizaciones de desarrollo, utilidades de mantenimiento, tareas repetitivas (setup, lint, migraciones, generación de datos, etc.) y tooling interno.

- **Propósito principal**: agrupar herramientas de soporte que no pertenecen a una app/agente/pipeline específico, pero facilitan el trabajo del equipo.
- **Recomendación**: documenta cada script (qué hace, parámetros, requisitos, ejemplos de uso) y procura que sean reproducibles (y seguros) en distintos entornos.
