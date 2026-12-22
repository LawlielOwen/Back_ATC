"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificacionController = void 0;
const Notificaciones_1 = require("../Service/Notificaciones");
class NotificacionController {
    static async getNotificaciones(req, res) {
        try {
            const id_asesor = parseInt(req.params.id);
            const leidas = req.query.leidas === 'true';
            if (isNaN(id_asesor)) {
                return res.status(400).json({ error: 'ID de asesor inválido' });
            }
            const notificaciones = await Notificaciones_1.NotificacionService.obtenerNotificacionesPorUsuario(id_asesor, leidas);
            res.status(200).json({ notificaciones });
        }
        catch (error) {
            console.error('Error al obtener notificaciones:', error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async marcarLeidas(req, res) {
        try {
            const id_asesor = parseInt(req.params.id);
            if (isNaN(id_asesor))
                return res.status(400).json({ error: 'ID inválido' });
            await Notificaciones_1.NotificacionService.marcarNotificacionesLeidas(id_asesor);
            res.status(200).json({ mensaje: 'Notificaciones actualizadas' });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno' });
        }
    }
}
exports.NotificacionController = NotificacionController;
