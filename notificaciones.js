// =====================================================================
// Centro de notificaciones — REGISTRA-IP · Práctica 8
// Se guardan en data/notificaciones.json. Cada notificación es para un
// destinatario (el nombre del autor de la obra) y se genera sola cuando:
//   (a) se detecta una similitud mayor a 70 % al registrar o comparar una obra
//   (b) un caso relacionado con sus obras se crea o cambia de estado
//
//   GET   /notificaciones              las del usuario conectado (header x-correo)
//   PATCH /notificaciones/:id/leida    marca una como leída
//   PATCH /notificaciones/leidas       marca todas como leídas
// =====================================================================
import express from 'express'
import fs from 'node:fs'

export function crearNotificaciones(archivo, nombreDeCorreo) {
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, '[]')
  const leer = () => JSON.parse(fs.readFileSync(archivo, 'utf8'))
  const guardar = (lista) => fs.writeFileSync(archivo, JSON.stringify(lista, null, 2))

  // Crea una notificación. Si trae "clave" y ese destinatario ya la tiene, no se repite
  // (así comparar la misma obra varias veces no llena la bandeja de avisos iguales).
  function notificar({ destinatario, tipo, titulo, mensaje, enlace, clave }) {
    if (!destinatario) return null
    const lista = leer()
    if (clave && lista.some((n) => n.destinatario === destinatario && n.clave === clave)) return null
    const notificacion = {
      id: `NOT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      destinatario,
      tipo, // 'similitud' | 'caso'
      titulo,
      mensaje,
      enlace,
      clave: clave ?? null,
      fecha: new Date().toISOString(),
      leida: false,
    }
    lista.push(notificacion)
    guardar(lista)
    return notificacion
  }

  // (a) Avisa a los autores de ambas obras cuando la similitud pasa de 70 %
  function notificarSimilitud(obra, similares) {
    for (const s of similares.filter((x) => x.porcentaje > 70)) {
      const clave = `similitud:${[obra.folio, s.obra.folio].sort().join('|')}`
      const destinatarios = new Set([obra.autor, s.obra.autor])
      for (const destinatario of destinatarios) {
        notificar({
          destinatario,
          tipo: 'similitud',
          titulo: `Coincidencia alta: ${s.porcentaje}%`,
          mensaje: `"${obra.titulo}" (${obra.folio}) y "${s.obra.titulo}" (${s.obra.folio}) tienen ${s.porcentaje}% de similitud.`,
          enlace: `/obras/${obra.folio}/similares`,
          clave,
        })
      }
    }
  }

  // (b) Avisa a los autores de las obras de un caso cuando se crea o cambia de estado
  function notificarCaso(caso, obras) {
    const autores = new Set(
      [caso.folioObraOriginal, caso.folioObraSospechosa]
        .map((folio) => obras.find((o) => o.folio === folio)?.autor)
        .filter(Boolean),
    )
    const esNuevo = caso.historial.length === 1
    for (const destinatario of autores) {
      notificar({
        destinatario,
        tipo: 'caso',
        titulo: esNuevo ? `Nuevo caso ${caso.folio}` : `${caso.folio}: ${caso.estado}`,
        mensaje: esNuevo
          ? `Se reportó un posible plagio entre ${caso.folioObraOriginal} y ${caso.folioObraSospechosa} (${caso.porcentajeSimilitud}%).`
          : `El caso de ${caso.folioObraOriginal} y ${caso.folioObraSospechosa} cambió a "${caso.estado}".`,
        enlace: '/casos',
      })
    }
  }

  const rutas = express.Router()

  // Notificaciones del usuario conectado, de la más reciente a la más antigua
  rutas.get('/', (req, res) => {
    const nombre = nombreDeCorreo(req.get('x-correo'))
    if (!nombre) return res.status(401).json({ errores: ['Falta el header x-correo de un usuario registrado.'] })
    const propias = leer()
      .filter((n) => n.destinatario === nombre)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
    res.json(propias)
  })

  // Marca como leídas todas las del usuario conectado
  rutas.patch('/leidas', (req, res) => {
    const nombre = nombreDeCorreo(req.get('x-correo'))
    if (!nombre) return res.status(401).json({ errores: ['Falta el header x-correo de un usuario registrado.'] })
    const lista = leer()
    let marcadas = 0
    for (const n of lista) {
      if (n.destinatario === nombre && !n.leida) {
        n.leida = true
        n.fechaLeida = new Date().toISOString()
        marcadas++
      }
    }
    guardar(lista)
    res.json({ marcadas })
  })

  // Marca una como leída; solo su destinatario puede hacerlo (403 si es de otro usuario)
  rutas.patch('/:id/leida', (req, res) => {
    const nombre = nombreDeCorreo(req.get('x-correo'))
    if (!nombre) return res.status(401).json({ errores: ['Falta el header x-correo de un usuario registrado.'] })
    const lista = leer()
    const notificacion = lista.find((n) => n.id === req.params.id)
    if (!notificacion) return res.status(404).json({ errores: ['No existe esa notificación.'] })
    if (notificacion.destinatario !== nombre) {
      return res.status(403).json({ errores: ['Esa notificación es de otro usuario.'] })
    }
    if (!notificacion.leida) {
      notificacion.leida = true
      notificacion.fechaLeida = new Date().toISOString()
      guardar(lista)
    }
    res.json(notificacion)
  })

  return { rutas, notificar, notificarSimilitud, notificarCaso, leer, guardar }
}
