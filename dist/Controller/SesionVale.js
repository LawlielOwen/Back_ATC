"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.obtenerIdSesionVale = obtenerIdSesionVale;
function obtenerIdSesionVale(req) {
    const usuario = req.user;
    const id = Number(usuario?.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}
