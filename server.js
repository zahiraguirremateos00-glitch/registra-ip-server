// =====================================================================
// REGISTRA-IP · Servidor de obras
// Autor: Zahir Aguirre Mateos · Boleta 2026602221
//
// - Express en el puerto 4000 con CORS habilitado
// - multer guarda los archivos de las obras en uploads/
// - Los metadatos de cada obra se guardan como JSON en data/obras/
// - Folio personalizado: OBRA-2221-### (últimos 4 dígitos de la boleta)
// =====================================================================
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { obrasSimilares } from './similitud.js'
import { crearRutasCasos } from './casos.js'
import { crearRutasUsuarios, nombreDeCorreo } from './usuarios.js'
import { crearNotificaciones } from './notificaciones.js'

// Render (y otros servicios) asignan el puerto en la variable PORT; en local se usa 4000
const PUERTO = Number(process.env.PORT) || 4000
const PREFIJO_FOLIO = 'OBRA-2221'
const TAMANO_MAXIMO = 20 * 1024 * 1024 // 20 MB
const CATEGORIAS = ['Diseño', 'Fotografía', 'Literatura', 'Audiovisual', 'Música', 'Otra']

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIR_UPLOADS = path.join(__dirname, 'uploads')
const DIR_OBRAS = path.join(__dirname, 'data', 'obras')
const DIR_CASOS = path.join(__dirname, 'data', 'casos')
const ARCHIVO_USUARIOS = path.join(__dirname, 'data', 'usuarios.json')
const ARCHIVO_NOTIFICACIONES = path.join(__dirname, 'data', 'notificaciones.json')

// Crea las carpetas si no existen
fs.mkdirSync(DIR_UPLOADS, { recursive: true })
fs.mkdirSync(DIR_OBRAS, { recursive: true })

// ---------- semilla de datos (Práctica 10) ----------
// El plan gratuito de Render no guarda archivos de forma permanente: al reiniciar o volver a
// desplegar, uploads/ y data/ quedan vacíos. Si no hay obras, se copian las de demostración
// de semilla/ (obras, archivos y casos) para que el sistema publicado nunca aparezca vacío.
function sembrarSiVacio() {
  const hayObras = fs.readdirSync(DIR_OBRAS).some((f) => f.endsWith('.json'))
  const DIR_SEMILLA = path.join(__dirname, 'semilla')
  if (hayObras || !fs.existsSync(DIR_SEMILLA)) return
  for (const [origen, destino] of [
    ['obras', DIR_OBRAS],
    ['casos', DIR_CASOS],
    ['uploads', DIR_UPLOADS],
  ]) {
    fs.mkdirSync(destino, { recursive: true })
    fs.cpSync(path.join(DIR_SEMILLA, origen), destino, { recursive: true })
  }
  console.log('Datos de demostración cargados desde semilla/')
}
sembrarSiVacio()

// ---------- multer: dónde y con qué nombre se guarda el archivo ----------
const almacenamiento = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DIR_UPLOADS),
  filename: (req, file, cb) => {
    // Nombre temporal; al asignar el folio se renombra a OBRA-2221-###.ext
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `tmp-${Date.now()}${ext}`)
  },
})

const upload = multer({ storage: almacenamiento, limits: { fileSize: TAMANO_MAXIMO } })

// ---------- utilidades ----------
function leerObras() {
  return fs
    .readdirSync(DIR_OBRAS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DIR_OBRAS, f), 'utf8')))
    .sort((a, b) => a.folio.localeCompare(b.folio))
}

// Siguiente folio consecutivo: OBRA-2221-001, OBRA-2221-002, ...
function siguienteFolio() {
  const numeros = leerObras()
    .map((o) => Number(o.folio.split('-').pop()))
    .filter((n) => !Number.isNaN(n))
  const siguiente = (numeros.length ? Math.max(...numeros) : 0) + 1
  return `${PREFIJO_FOLIO}-${String(siguiente).padStart(3, '0')}`
}

function borrarArchivo(file) {
  if (file) fs.rm(file.path, { force: true }, () => {})
}

// ---------- servidor ----------
const app = express()
app.use(cors())
app.use(express.json())
// Permite ver los archivos guardados: http://localhost:4000/uploads/OBRA-2221-001.png
app.use('/uploads', express.static(DIR_UPLOADS))

// Usuarios y roles (Práctica 8)
app.use('/usuarios', crearRutasUsuarios(ARCHIVO_USUARIOS))

// Centro de notificaciones (Práctica 8)
const notificaciones = crearNotificaciones(ARCHIVO_NOTIFICACIONES, (correo) =>
  nombreDeCorreo(ARCHIVO_USUARIOS, correo),
)
app.use('/notificaciones', notificaciones.rutas)

// Casos de posible plagio (Práctica 7); avisa a los autores en cada cambio
app.use(
  '/casos',
  crearRutasCasos(DIR_CASOS, leerObras, (caso) => notificaciones.notificarCaso(caso, leerObras())),
)

app.get('/', (req, res) => {
  res.json({ servicio: 'registra-ip-server', estado: 'ok' })
})

// GET /obras -> lista de todas las obras registradas
app.get('/obras', (req, res) => {
  res.json(leerObras())
})

// GET /obras/:folio -> una obra (vista de detalle y certificado)
app.get('/obras/:folio', (req, res) => {
  const obra = leerObras().find((o) => o.folio === req.params.folio)
  if (!obra) return res.status(404).json({ errores: ['No existe una obra con ese folio.'] })
  res.json(obra)
})

// GET /obras/:folio/similares -> las 3 obras más parecidas (simulación educativa, ver similitud.js)
app.get('/obras/:folio/similares', (req, res) => {
  const todas = leerObras()
  const obra = todas.find((o) => o.folio === req.params.folio)
  if (!obra) return res.status(404).json({ errores: ['No existe una obra con ese folio.'] })
  const similares = obrasSimilares(obra, todas, 3)
  notificaciones.notificarSimilitud(obra, similares) // (a) coincidencia > 70 % al comparar
  res.json({ obra, similares })
})

// POST /obras -> recibe el archivo (campo "archivo") y los metadatos
app.post('/obras', upload.single('archivo'), (req, res) => {
  const { folio = '', titulo = '', categoria = '', descripcion = '', autor = '' } = req.body

  // Validación en el servidor (no se confía solo en el frontend)
  const errores = []
  if (!req.file) errores.push('Falta el archivo de la obra.')
  if (titulo.trim().length < 5) errores.push('El título debe tener mínimo 5 caracteres.')
  if (!CATEGORIAS.includes(categoria)) errores.push('La categoría no es válida.')
  if (!autor.trim()) errores.push('Falta el autor.')
  // El cliente envía el prefijo de folio; debe ser el personalizado
  if (folio && !folio.startsWith(PREFIJO_FOLIO)) errores.push(`El folio debe usar el prefijo ${PREFIJO_FOLIO}.`)

  if (errores.length) {
    borrarArchivo(req.file)
    return res.status(400).json({ errores })
  }

  const nuevoFolio = siguienteFolio()
  const ext = path.extname(req.file.originalname).toLowerCase()
  const nombreArchivo = `${nuevoFolio}${ext}`
  fs.renameSync(req.file.path, path.join(DIR_UPLOADS, nombreArchivo))

  const obra = {
    folio: nuevoFolio,
    titulo: titulo.trim(),
    categoria,
    descripcion: descripcion.trim(),
    autor: autor.trim(),
    archivo: {
      nombreOriginal: req.file.originalname,
      guardadoComo: nombreArchivo,
      tipo: req.file.mimetype,
      tamano: req.file.size,
      url: `/uploads/${nombreArchivo}`,
    },
    fechaRegistro: new Date().toISOString(),
  }

  fs.writeFileSync(path.join(DIR_OBRAS, `${nuevoFolio}.json`), JSON.stringify(obra, null, 2))
  // (a) coincidencia > 70 % al registrar: se compara la obra nueva contra todas
  notificaciones.notificarSimilitud(obra, obrasSimilares(obra, leerObras(), 3))
  res.status(201).json(obra)
})

// Errores de multer (por ejemplo, archivo demasiado grande)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera los 20 MB.' : err.message
    return res.status(400).json({ errores: [mensaje] })
  }
  next(err)
})

// En Render hay que escuchar en todas las interfaces para que detecte el puerto
app.listen(PUERTO, '0.0.0.0', () => {
  console.log(`REGISTRA-IP server escuchando en http://localhost:${PUERTO}`)
})
