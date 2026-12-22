"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificacionService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class NotificacionService {
    static async obtenerNotificacionesPorUsuario(id_asesor, leidas = false) {
        const leida_filtro = leidas ? 1 : 0;
        const [rows] = await db_1.default.query('SELECT * FROM verNotificaciones WHERE id_asesor = ? AND leida = ? LIMIT 20', [id_asesor, leida_filtro]);
        return rows;
    }
    static async marcarNotificacionesLeidas(id_asesor) {
        await db_1.default.query('UPDATE notificaciones SET leida = 1 WHERE id_asesor = ? AND leida = 0', [id_asesor]);
    }
}
exports.NotificacionService = NotificacionService;
