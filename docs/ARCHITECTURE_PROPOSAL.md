# TrackFlow · Propuesta de arquitectura de backend

**Borrador para revisión técnica** · 16 de diciembre de 2026

Propongo una **arquitectura en capas dentro de un monolito modular**. Desplegaríamos
una sola aplicación FastAPI en `services/api/`, con módulos organizados por dominio.
Empezaría por el seguimiento. Hoy los coordinadores consultan varios portales
para averiguar dónde está cada paquete y cuándo se confirmó su estado por última vez.

## Por qué empezar con una sola API

Según el [briefing de TrackFlow](../CONTEXT.md), seis coordinadores gestionan
ocho transportistas entre España y Estados Unidos. Los quince agentes de atención
también necesitan conocer el estado de los envíos. Si cada equipo interpreta
los códigos del transportista por su cuenta, un mismo intento de entrega fallido
podría aparecer como incidencia en el almacén y como entrega en curso en soporte.
El módulo de envíos debe ofrecer una única interpretación a ambos equipos.

El equipo técnico cuenta con siete personas y ya mantiene dos sistemas de gestión
de almacén (SGA), un ERP antiguo y conexiones poco documentadas. Dividir ahora
el seguimiento, los pedidos y las devoluciones en microservicios permitiría
desplegarlos por separado, pero obligaría a coordinar versiones, fallos de red
y trazas entre servicios para resolver una sola consulta. Con una aplicación,
los módulos pueden llamarse dentro del mismo proceso y probar juntos ese recorrido.
La decisión sigue la [orientación del monorepo](../README.es.md).

El coste es compartir despliegue y capacidad. Si las actualizaciones de los
transportistas retrasan las consultas del panel, mediría el tiempo de respuesta
y la antigüedad de los eventos pendientes. Si el retraso persiste bajo carga,
separaría primero el procesamiento de eventos en un proceso de trabajo independiente,
manteniendo las mismas reglas de seguimiento.

## Organización de la aplicación

La [guía de FastAPI para aplicaciones con varios archivos](https://fastapi.tiangolo.com/tutorial/bigger-applications/)
reúne los routers en una aplicación principal y permite compartir dependencias.
Conservaría ese mecanismo y colocaría cada router junto a sus reglas y datos.
Así, quien cambie una política de devolución encontrará en el mismo módulo
la operación HTTP, la decisión y su persistencia.

El árbol propuesto muestra en detalle el módulo de envíos.

```text
services/api/
├── README.md                   Alcance, configuración y arranque del servicio
├── app/
│   ├── __init__.py
│   ├── main.py                 Registro de routers y middleware
│   ├── dependencies.py         Identidad, permisos y sesión por petición
│   ├── core/
│   │   ├── config.py           Configuración del entorno
│   │   └── database.py         Conexión y creación de sesiones
│   ├── domains/
│   │   ├── inventory/
│   │   ├── orders/
│   │   ├── carriers/
│   │   ├── shipments/
│   │   │   ├── router.py      Operaciones HTTP de envíos
│   │   │   ├── schemas.py     Datos de entrada y salida
│   │   │   ├── service.py     Historial y transiciones de estado
│   │   │   ├── repository.py  Consultas y escritura de eventos
│   │   │   └── models.py      Registros persistentes de envío y evento
│   │   └── returns/
│   └── integrations/
│       ├── carriers/           Traducción de formatos por transportista
│       └── warehouses/         Lectura de cada SGA en su formato de origen
└── tests/
    ├── unit/                  Reglas con ejemplos de eventos
    └── integration/           Rutas, permisos y persistencia
```

Cada dominio incorporaría las capas que necesite. El **router** valida el
contrato HTTP mediante esquemas de Pydantic y delega en el **servicio**.
El servicio aplica las reglas y pide datos al **repositorio** o a un
**adaptador** externo. Solo el módulo propietario escribe sus registros.
Por ejemplo, Devoluciones consultaría a Envíos para confirmar una entrega
y guardaría su propia decisión sin modificar el historial del paquete.

Siguiendo el [ejemplo de modelos de FastAPI](https://fastapi.tiangolo.com/tutorial/sql-databases/),
separaría el modelo almacenado de la respuesta al panel. Un evento puede conservar
el código original del proveedor para investigar incidencias, mientras que la
consulta de seguimiento devuelve el estado normalizado y su fecha. Usaría una
base relacional para vincular pedidos, envíos y eventos, y para guardar el evento
y el cambio de estado en una misma transacción.

## Routers y contrato HTTP

Cada `router.py` expondría un `APIRouter` con su prefijo y etiqueta de dominio.
En `main.py`, `include_router` añadiría el prefijo común `/api/v1`. Las rutas
de la tabla son relativas a esa base. Una dependencia compartida identificaría
al usuario y cada operación comprobaría su permiso y acceso a la marca solicitada.

| Dominio | Método y ruta | Responsabilidad |
| --- | --- | --- |
| Inventario | `GET /inventory/{sku}?warehouse=Zaragoza` | Consultar existencias con la fecha de lectura de cada SGA. Sin filtro, devolver una fila por almacén. |
| Pedidos | `GET /orders` | Listar los pedidos visibles para el operador y su etapa para el panel. |
| Pedidos | `GET /orders/{order_id}` | Consultar la preparación y las referencias de los envíos asociados. |
| Transportistas | `GET /carriers?country=Spain` | Listar proveedores por país. La cobertura de una ruta concreta requiere validación adicional. |
| Envíos | `GET /shipments/{shipment_id}/tracking` | Recuperar el último estado confirmado y el historial ordenado. |
| Devoluciones | `POST /returns` | Registrar una solicitud vinculada al envío y sus artículos, pendiente de revisión humana. |
| Devoluciones | `GET /returns/{return_id}` | Consultar la solicitud y la decisión registrada. |

### Del pedido del panel al seguimiento de cada paquete

El [panel actual](../uis/backoffice/src/data.ts) identifica pedidos mediante
`Order.id`. Los [modelos logísticos](../packages/logistics/src/types/models.ts)
identifican envíos mediante `Shipment.id`. Hoy los dos conjuntos de ejemplos
son independientes. La relación se establecería al registrar cada envío.

1. El operador selecciona un pedido del listado. El detalle de Pedidos devuelve
   `shipmentIds`, una lista de referencias internas que enlaza el pedido con
   sus envíos. Una lista vacía indica que aún no hay paquetes registrados.
2. Si hay dos paquetes, el panel permite consultar cada uno con su propio
   `shipment_id`. Envíos resuelve la referencia del transportista. El panel
   conserva la misma ruta aunque cambie el proveedor.
3. La respuesta incluye `shipmentId`, `status`, `lastConfirmedAt`, `syncPending`
   y `events`. Sin avisos confirmados, la fecha y el estado de seguimiento
   serían nulos y el historial estaría vacío. El panel mostraría esa ausencia
   sin sobrescribir la etapa del pedido.

El contrato JSON conservaría los nombres en camelCase y los valores técnicos
del paquete cuando los campos sean equivalentes. El cliente convertiría las
fechas ISO 8601 en UTC a `Date` y mantendría kg, cm, km y USD en los cálculos.
Mostraría `Los Angeles` como «Los Ángeles» y `In transit` como «En tránsito».
La etapa «Revisión de devolución» pertenece al pedido y puede coexistir con
un envío `Delivered`. Así se conservan los filtros del panel sin alterar
el historial del transportista.

### Caso de prueba propuesto · Dos avisos fuera de orden

1. Un adaptador recibe una entrega de las 15:10 UTC. Traduce el código del
   proveedor a `Delivered` y conserva la hora del suceso y la de recepción.
2. A las 15:15 llega un aviso de tránsito ocurrido a las 14:50. Envíos lo
   incorpora al historial sin hacer retroceder el estado. Si el proveedor
   repite el aviso con el mismo identificador, la combinación única de
   proveedor, envío e identificador de evento evita duplicarlo.
3. El backoffice solicita el seguimiento. La API responde `200` con ambos
   eventos ordenados y `Delivered` como estado actual. Si falla la siguiente
   sincronización, conserva las 15:10 UTC como última confirmación y activa
   `syncPending`. Un identificador inexistente devolvería `404`.

Antes de conectar al primer transportista habría que confirmar qué identificadores,
zonas horarias y mecanismos de corrección ofrece. Una rectificación explícita
de una entrega requiere revisión y trazabilidad propias.

## Frontend y backend independientes en el monorepo

La [plantilla oficial de FastAPI](https://fastapi.tiangolo.com/project-generation/)
combina una API con un cliente React. Mantendría las aplicaciones de TrackFlow
en `uis/` y la API en `services/`. Esto permite revisar un cambio de contrato
y su consumidor en el mismo repositorio, con dependencias, compilaciones y
despliegues independientes. Separar repositorios añadiría coordinación para
cada cambio compartido dentro del mismo equipo.

- **Comunicación.** El backoffice solicitaría JSON por HTTP usando el contrato
  OpenAPI publicado por FastAPI. La interfaz presentaría el estado recibido
  y gestionaría la carga y los errores. El servidor decidiría las transiciones.
  Para retirar un campo, primero migraríamos los consumidores que aún lo leen.
- **Configuración.** En desarrollo propondría `VITE_API_URL=http://localhost:8000/api/v1`
  para el panel. [Vite expone al navegador las variables con prefijo VITE_](https://vite.dev/guide/env-and-mode).
  Solo el servidor leería la conexión a la base de datos y las credenciales
  de proveedores mediante [Settings de FastAPI](https://fastapi.tiangolo.com/advanced/settings/).
- **CORS.** El puerto distingue el origen del panel del de la API. Configuraría
  [CORSMiddleware](https://fastapi.tiangolo.com/tutorial/cors/) con
  `http://localhost:5174` en desarrollo, métodos `GET` y `POST` y cabeceras
  `Authorization` y `Content-Type`. En producción permitiría solo los orígenes
  aprobados para ese entorno. La API verificaría los permisos incluso cuando
  la petición proceda de un origen permitido.

Hoy el [backoffice](../uis/backoffice/README.md) muestra datos ficticios.
El [formulario corporativo](../uis/website/README.md) simula el envío y el
[tracker de candidaturas](../uis/talent-pipeline-tracker/README.md) consume
una API de demostración independiente mediante `NEXT_PUBLIC_API_URL`.
La primera integración prevista sería de solo lectura, con pedidos, envíos y
eventos de prueba relacionados entre sí. Mantendría el aviso de demostración
y comprobaría que los filtros y recuentos del panel siguen coincidiendo con
el listado. El laboratorio TypeScript seguiría funcionando de forma autónoma.

## Riesgos y controles

| Si el equipo… | Consecuencia en TrackFlow | Cómo detectarla o prevenirla |
| --- | --- | --- |
| Copia reglas del [laboratorio](../packages/logistics/README.md) al panel y a la API | La opción más barata podría carecer de cobertura en destino. | Centralizar la selección en Transportistas y probar una ruta donde el proveedor más barato quede excluido. |
| Mezcla los dos SGA en una consulta sin distinguir la procedencia | Un dato antiguo o una lectura fallida podría interpretarse como stock disponible o como cero unidades. | Devolver almacén y fecha por lectura. Simular la caída de un SGA y comprobar que el otro sigue disponible. |
| Permite que cada router consulte directamente las tablas de otros módulos | Una devolución podría saltarse la comprobación de entrega o exponer datos de otra marca. | Exigir la consulta al servicio propietario y probar que una marca no puede consultar ni devolver envíos ajenos. |
| Deja los errores de sincronización en registros aislados | Soporte podría seguir comunicando estados antiguos sin conocer el fallo. | Registrar proveedor, identificador de correlación y última sincronización correcta. Alertar al superar el intervalo acordado con Operaciones. |
