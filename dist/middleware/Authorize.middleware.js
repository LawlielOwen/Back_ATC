"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificarRol = verificarRol;
function verificarRol(...rolesPermitidos) {
    return (req, res, next) => {
        const rolUsuario = req.usuario?.Rol;
        if (!rolUsuario || !rolesPermitidos.includes(rolUsuario)) {
            return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' });
        }
        next();
    };
}
