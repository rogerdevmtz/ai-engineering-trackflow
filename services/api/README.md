# TrackFlow · Análisis de incidencias

El script y la API usan [el mismo módulo](app/incidents/service.py) de Python
para validar, contar y exportar. La lectura avanza fila a fila. Un índice de
un millón de posiciones permite detectar identificadores repetidos sin
almacenar el historial de clientes. Se conserva la primera aparición del
identificador, incluso si esa fila tiene otro error.

## Uso local

Desde la raíz del monorepo, con Python 3.13, crear y activar un entorno virtual.
En Windows PowerShell, usar `.venv\Scripts\Activate.ps1` para activarlo.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r services/api/requirements.txt
python -m uvicorn services.api.app.main:app --host 127.0.0.1 --port 8000
```

En otra terminal, arrancar el [backoffice](../../uis/backoffice/README.md).

```sh
pnpm --dir uis/backoffice install --frozen-lockfile
pnpm --dir uis/backoffice dev
```

Abrir [Incidencias](http://127.0.0.1:5174/?incidencias), seleccionar o arrastrar
[la muestra](../../scripts/incidents-trackflow.csv) y pulsar «Descargar CSV».
Vite reenvía las peticiones al proceso local. El navegador usa un solo origen.
Para ejecutar solo el [script](../../scripts/README.es.md), basta con Python.

## Contrato y límites

- `POST /api/incidents/analyze` recibe el archivo en el campo `file` de
  `multipart/form-data`. Devuelve totales, errores, categorías, estados,
  países, distribución y media de satisfacción. Una fila puede infringir
  varias reglas, pero se excluye una sola vez. Sin cierres válidos la media
  es `null`. Los registros individuales nunca forman parte del informe.
- `GET /api/incidents/results/export` descarga `results.csv` con las columnas
  `metric,value`. Debe conservarse la cookie del análisis. La interfaz envía
  la versión del informe en `If-Match` para evitar descargar otro resultado
  si se analiza un archivo en una segunda pestaña.
- Un archivo vacío, sin filas o mal formado devuelve 400. Una extensión distinta
  de CSV devuelve 415. Sin el campo de archivo se recibe 422. Un informe
  ausente o caducado devuelve 404 y una versión desactualizada devuelve 412.

Entorno local de demostración, sin autenticación y con un único proceso.
Usar datos de prueba. FastAPI puede utilizar almacenamiento temporal durante
la carga. La aplicación conserva hasta 128 resúmenes en memoria y permite
descargarlos durante 30 minutos como máximo. Al reiniciar se pierden.
No exponer el servicio públicamente.

## Pruebas

Con el entorno activo, desde la raíz del repositorio:

```sh
python -m pip install httpx2==2.18.1
python -m unittest discover -s services/api/tests -v
```
