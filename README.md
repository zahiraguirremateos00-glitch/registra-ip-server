# REGISTRA-IP · Servidor
**Zahir Aguirre Mateos** · Boleta 2026602221

Backend en Node.js + Express de REGISTRA-IP. Recibe los archivos de las obras y sus metadatos.
Lo usa el frontend [registra-ip-2221](https://github.com/zahiraguirremateos00-glitch/registra-ip-2221).

**API publicada:** https://registra-ip-server-2221.onrender.com (Render, plan gratuito)

## Despliegue en Render (Práctica 10)
- `render.yaml` define el servicio web gratuito `registra-ip-server-2221` (Render → New → Blueprint → este repositorio).
- El puerto se toma de la variable `PORT` que asigna Render (en local, 4000).
- El plan gratuito no guarda archivos de forma permanente y se duerme tras unos 15 minutos sin uso. Al arrancar sin datos, `server.js` copia las obras, archivos y casos de demostración de `semilla/`.

## Cómo correrlo
```
npm install
npm run dev
```
Queda escuchando en http://localhost:4000

## Endpoints
| Método | Ruta | Qué hace |
|---|---|---|
| `POST` | `/obras` | Recibe `archivo` (multipart) y los metadatos: `folio`, `titulo`, `categoria`, `descripcion`, `autor`. Guarda el archivo en `uploads/` y el JSON en `data/obras/` |
| `GET` | `/obras` | Regresa la lista de obras registradas |
| `GET` | `/obras/:folio` | Regresa una obra (vista de detalle y certificado) |
| `GET` | `/obras/:folio/similares` | Compara la obra contra todas las demás y regresa las 3 más parecidas con su porcentaje |

## Casos de plagio (Práctica 7)
| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/casos` | Lista de casos |
| `GET` | `/casos/:folio` | Un caso |
| `POST` | `/casos` | Crea un caso con `folioObraOriginal`, `folioObraSospechosa` y `porcentajeSimilitud`. Folio `CASO-2221-###`, estado inicial **Reportado** |
| `PATCH` | `/casos/:folio/estado` | Cambia el estado (`{ "estado": "En revisión" }`) |

Los casos se guardan como JSON en `data/casos/` (código en `casos.js`).

**Transiciones válidas:** Reportado → En revisión → Resuelto, un paso a la vez. Cualquier otra (saltar de Reportado a Resuelto, regresar de estado o mover un caso Resuelto) responde **400** con el motivo.

## Roles, permisos y notificaciones (Práctica 8)
Roles: **Creador**, **Moderador**, **Administrador** (`permisos.js`). El cliente manda su rol en `x-rol` y su correo en `x-correo`.

| Método | Ruta | Quién |
|---|---|---|
| `POST` | `/usuarios/sesion` | Inicia sesión y regresa el usuario con su rol (nuevos = Creador) |
| `GET` | `/usuarios` | Administrador |
| `PATCH` | `/usuarios/:correo/rol` | Administrador |
| `PATCH` | `/casos/:folio/estado` | Moderador o Administrador (si no, **403**) |
| `GET` | `/notificaciones` | Las del usuario de `x-correo` |
| `PATCH` | `/notificaciones/:id/leida` | Solo su destinatario (si no, 403) |
| `PATCH` | `/notificaciones/leidas` | Marca todas las del usuario |

Las notificaciones se generan solas (`notificaciones.js`): similitud mayor a 70 % al registrar o comparar una obra, y creación o cambio de estado de un caso, para los autores de las obras involucradas.

## Similitud (Práctica 6)
`similitud.js` calcula el porcentaje con el **índice de Jaccard** sobre las palabras clave del título + descripción:
palabras en común ÷ palabras únicas de ambas obras × 100. Es una **simulación educativa**, no un detector de plagio profesional.
| `GET` | `/uploads/<archivo>` | Sirve el archivo guardado |

## Folio personalizado
Cada obra recibe un folio consecutivo **`OBRA-2221-###`** (últimos 4 dígitos de la boleta).
El archivo se guarda con ese mismo nombre, por ejemplo `uploads/OBRA-2221-001.png`.

**Práctica 3:** Wizard de registro de obra (backend con multer y persistencia de archivos y metadatos).
