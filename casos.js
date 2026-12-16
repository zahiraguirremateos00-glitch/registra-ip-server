// =====================================================================
// Casos de posible plagio — REGISTRA-IP · Práctica 7
// Cada caso es un JSON en data/casos/ con folio CASO-2221-###
// (últimos 4 dígitos de la boleta 2026602221).
//
// Rutas:
//   GET   /casos                 lista de casos
//   GET   /casos/:folio          un caso
//   POST  /casos                 crea un caso (estado inicial: Reportado)
//   PATCH /casos/:folio/estado   cambia el estado de un caso
// =====================================================================
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { requierePermiso } from './permisos.js'

export const PREFIJO_CASO = 'CASO-2221'
export const ESTADOS = ['Reportado', 'En revisión', 'Resuelto']

// ---------------------------------------------------------------------
// Transiciones válidas: solo se avanza un paso, en orden.
//   Reportado -> En revisión -> Resuelto
// No se puede saltar de Reportado a Resuelto: un caso no puede tener
// dictamen sin que alguien haya revisado las obras. Así cada caso
// resuelto tiene en su historial una etapa de revisión (trazabilidad),
// y un clic o arrastre accidental no cierra un caso sin analizarlo.
// Tampoco se regresa de estado: Resuelto es final.
// La regla vive en el BACKEND para que ningún cliente (ni otra app ni una
// petición hecha a mano) pueda saltársela.
// ---------------------------------------------------------------------
export const TRANSICIONES = {
  Reportado: ['En revisión'],
  'En revisión': ['Resuelto'],
  Resuelto: [],
}

// alCambiar(caso): se llama al crear un caso y en cada cambio de estado (notificaciones, Práctica 8)
export function crearRutasCasos(dirCasos, leerObras, alCambiar = () => {}) {
  fs.mkdirSync(dirCasos, { recursive: true })
  const rutas = express.Router()

  const archivoDe = (folio) => path.join(dirCasos, `${folio}.json`)
  const guardar = (caso) => fs.writeFileSync(archivoDe(caso.folio), JSON.stringify(caso, null, 2))

  function leerCasos() {
    return fs
      .readdirSync(dirCasos)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(dirCasos, f), 'utf8')))
      .sort((a, b) => a.folio.localeCompare(b.folio))
  }

  function leerCaso(folio) {
    if (!/^CASO-\d{4}-\d{3}$/.test(folio) || !fs.existsSync(archivoDe(folio))) return null
    return JSON.parse(fs.readFileSync(archivoDe(folio), 'utf8'))
  }

  function siguienteFolio() {
    const numeros = leerCasos().map((c) => Number(c.folio.split('-').pop()))
    const siguiente = (numeros.length ? Math.max(...numeros) : 0) + 1
    return `${PREFIJO_CASO}-${String(siguiente).padStart(3, '0')}`
  }

  rutas.get('/', (req, res) => {
    res.json(leerCasos())
  })

  rutas.get('/:folio', (req, res) => {
    const caso = leerCaso(req.params.folio)
    if (!caso) return res.status(404).json({ errores: ['No existe un caso con ese folio.'] })
    res.json(caso)
  })

  rutas.post('/', (req, res) => {
    const { folioObraOriginal, folioObraSospechosa } = req.body ?? {}
    const porcentajeSimilitud = Number(req.body?.porcentajeSimilitud)
    const obras = leerObras()
    const existe = (folio) => obras.some((o) => o.folio === folio)

    const errores = []
    if (!existe(folioObraOriginal)) errores.push('La obra original no existe.')
    if (!existe(folioObraSospechosa)) errores.push('La obra sospechosa no existe.')
    if (folioObraOriginal && folioObraOriginal === folioObraSospechosa) {
      errores.push('Una obra no se puede reportar contra sí misma.')
    }
    if (!Number.isFinite(porcentajeSimilitud) || porcentajeSimilitud < 0 || porcentajeSimilitud > 100) {
      errores.push('El porcentaje de similitud debe estar entre 0 y 100.')
    }
    if (errores.length) return res.status(400).json({ errores })

    // Evita duplicados: no puede haber dos casos abiertos del mismo par de obras
    const par = [folioObraOriginal, folioObraSospechosa].sort().join('|')
    const abierto = leerCasos().find(
      (c) =>
        c.estado !== 'Resuelto' &&
        [c.folioObraOriginal, c.folioObraSospechosa].sort().join('|') === par,
    )
    if (abierto) {
      return res.status(409).json({
        errores: [`Ya existe el caso ${abierto.folio} abierto para estas obras.`],
        caso: abierto,
      })
    }

    const ahora = new Date().toISOString()
    const caso = {
      folio: siguienteFolio(),
      folioObraOriginal,
      folioObraSospechosa,
      porcentajeSimilitud,
      estado: 'Reportado',
      fechaReporte: ahora,
      fechaEstado: ahora, // desde cuándo está en el estado actual
      historial: [{ estado: 'Reportado', fecha: ahora }],
    }
    guardar(caso)
    alCambiar(caso)
    res.status(201).json(caso)
  })

  // Práctica 8: solo Moderador o Administrador pueden mover casos (si no, 403).
  // La validación va en el BACKEND porque el frontend se puede saltar: cualquiera
  // puede mandar el PATCH con Postman, curl o la consola del navegador aunque el
  // tablero se vea en modo solo lectura. Ocultar el botón no es seguridad.
  rutas.patch('/:folio/estado', requierePermiso('moverCasos'), (req, res) => {
    const caso = leerCaso(req.params.folio)
    if (!caso) return res.status(404).json({ errores: ['No existe un caso con ese folio.'] })

    const nuevo = req.body?.estado
    if (!ESTADOS.includes(nuevo)) {
      return res.status(400).json({ errores: [`Estado inválido. Usa: ${ESTADOS.join(', ')}.`] })
    }
    if (nuevo === caso.estado) return res.json(caso)
    if (!TRANSICIONES[caso.estado].includes(nuevo)) {
      const permitidos = TRANSICIONES[caso.estado]
      return res.status(400).json({
        errores: [
          `Transición inválida: no se puede pasar de "${caso.estado}" a "${nuevo}". ` +
            (permitidos.length
              ? `Desde "${caso.estado}" solo se puede pasar a "${permitidos.join('", "')}".`
              : `"${caso.estado}" es un estado final.`),
        ],
      })
    }

    const ahora = new Date().toISOString()
    caso.estado = nuevo
    caso.fechaEstado = ahora
    caso.historial.push({ estado: nuevo, fecha: ahora, rol: req.get('x-rol'), por: req.get('x-correo') ?? null })
    guardar(caso)
    alCambiar(caso)
    res.json(caso)
  })

  return rutas
}
