// =====================================================================
// Roles y permisos — REGISTRA-IP · Práctica 8
//
//   Creador        ve y gestiona solo sus propias obras
//   Moderador      + revisa y resuelve casos de plagio de cualquier creador
//   Administrador  + gestiona usuarios (asigna roles)
//
// El cliente envía su rol en el header "x-rol". AVISO: en un sistema real
// el rol NO se confiaría a un header que el cliente puede escribir; vendría
// de un token firmado (JWT) o de la sesión del servidor. Aquí se usa así
// porque lo pide la práctica, pero la idea es la misma: el servidor decide.
// =====================================================================
export const ROLES = ['Creador', 'Moderador', 'Administrador']

export const PERMISOS = {
  moverCasos: ['Moderador', 'Administrador'],
  gestionarUsuarios: ['Administrador'],
}

export function tienePermiso(rol, permiso) {
  return PERMISOS[permiso]?.includes(rol) ?? false
}

// Middleware de Express: responde 403 si el rol del header no tiene el permiso
export function requierePermiso(permiso) {
  return (req, res, next) => {
    const rol = req.get('x-rol')
    if (!rol || !ROLES.includes(rol)) {
      return res.status(403).json({ errores: ['Falta un rol válido en el header x-rol.'] })
    }
    if (!tienePermiso(rol, permiso)) {
      return res.status(403).json({
        errores: [`Permiso denegado: el rol "${rol}" no puede realizar esta acción (requiere ${PERMISOS[permiso].join(' o ')}).`],
      })
    }
    next()
  }
}
