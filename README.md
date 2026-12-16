# REGISTRA-IP · Servidor
**Zahir Aguirre Mateos** · Boleta 2026602221

Backend en Node.js + Express de REGISTRA-IP. Recibe los archivos de las obras y sus metadatos.
Lo usa el frontend [registra-ip-2221](https://github.com/zahiraguirremateos00-glitch/registra-ip-2221).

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

## Similitud (Práctica 6)
`similitud.js` calcula el porcentaje con el **índice de Jaccard** sobre las palabras clave del título + descripción:
palabras en común ÷ palabras únicas de ambas obras × 100. Es una **simulación educativa**, no un detector de plagio profesional.
| `GET` | `/uploads/<archivo>` | Sirve el archivo guardado |

## Folio personalizado
Cada obra recibe un folio consecutivo **`OBRA-2221-###`** (últimos 4 dígitos de la boleta).
El archivo se guarda con ese mismo nombre, por ejemplo `uploads/OBRA-2221-001.png`.

**Práctica 3:** Wizard de registro de obra (backend con multer y persistencia de archivos y metadatos).
