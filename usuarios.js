// =====================================================================
// Usuarios y roles — REGISTRA-IP · Práctica 8
// Se guardan en data/usuarios.json. Al arrancar por primera vez se crean
// los usuarios de prueba, uno por rol.
//
//   POST  /usuarios/sesion        inicia sesión (o registra) y regresa el rol
//   GET   /usuarios               lista de usuarios          (Administrador)
//   PATCH /usuarios/:correo/rol   cambia el rol de un usuario (Administrador)
// =====================================================================
import express from 'express'
import fs from 'node:fs'
import { requierePermiso, ROLES } from './permisos.js'

// Usuarios de prueba. El Moderador incluye el nombre del alumno (personalización).
export const USUARIOS_DE_PRUEBA = [
  { nombre: 'Zahir Aguirre Mateos', correo: 'zahir.aguirre.mateos.00@gmail.com', tipoCreador: 'Diseñador', rol: 'Creador' },
  { nombre: 'Zahir Aguirre Mateos (Moderador)', correo: 'moderador.zahir@registra-ip.test', tipoCreador: 'Diseñador', rol: 'Moderador' },
  { nombre: 'Administración REGISTRA-IP', correo: 'admin@registra-ip.test', tipoCreador: 'Escritor', rol: 'Administrador' },
  { nombre: 'Mariana Ríos Pérez', correo: 'mariana.rios@registra-ip.test', tipoCreador: 'Escritor', rol: 'Creador' },
]

// Nombre del usuario dado su correo (o null si no está registrado)
export function nombreDeCorreo(archivo, correo) {
  if (!correo || !fs.existsSync(archivo)) return null
  const usuarios = JSON.parse(fs.readFileSync(archivo, 'utf8'))
  return usuarios.find((u) => u.correo === correo.toLowerCase())?.nombre ?? null
}

export function crearRutasUsuarios(archivo) {
  if (!fs.existsSync(archivo)) {
    const ahora = new Date().toISOString()
    fs.writeFileSync(archivo, JSON.stringify(USUARIOS_DE_PRUEBA.map((u) => ({ ...u, fechaRegistro: ahora })), null, 2))
  }
  const leer = () => JSON.parse(fs.readFileSync(archivo, 'utf8'))
  const guardar = (usuarios) => fs.writeFileSync(archivo, JSON.stringify(usuarios, null, 2))
  const rutas = express.Router()

  // Inicio de sesión: si el correo ya existe regresa su rol; si no, lo registra como Creador
  rutas.post('/sesion', (req, res) => {
    const nombre = req.body?.nombre?.trim()
    const correo = req.body?.correo?.trim().toLowerCase()
    const tipoCreador = req.body?.tipoCreador
    if (!nombre || !correo) return res.status(400).json({ errores: ['Faltan nombre y correo.'] })

    const usuarios = leer()
    const existente = usuarios.find((u) => u.correo === correo)
    if (existente) return res.json(existente)

    const nuevo = { nombre, correo, tipoCreador, rol: 'Creador', fechaRegistro: new Date().toISOString() }
    usuarios.push(nuevo)
    guardar(usuarios)
    res.status(201).json(nuevo)
  })

  rutas.get('/', requierePermiso('gestionarUsuarios'), (req, res) => {
    res.json(leer())
  })

  rutas.patch('/:correo/rol', requierePermiso('gestionarUsuarios'), (req, res) => {
    const usuarios = leer()
    const usuario = usuarios.find((u) => u.correo === req.params.correo.toLowerCase())
    if (!usuario) return res.status(404).json({ errores: ['No existe ese usuario.'] })
    const rol = req.body?.rol
    if (!ROLES.includes(rol)) return res.status(400).json({ errores: [`Rol inválido. Usa: ${ROLES.join(', ')}.`] })

    const administradores = usuarios.filter((u) => u.rol === 'Administrador')
    if (usuario.rol === 'Administrador' && rol !== 'Administrador' && administradores.length === 1) {
      return res.status(400).json({ errores: ['Debe quedar al menos un Administrador.'] })
    }
    usuario.rol = rol
    guardar(usuarios)
    res.json(usuario)
  })

  return rutas
}
