"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricaService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class MetricaService {
    static async obtenerProductosTop(idAsesor = null, meses = 3) {
        const [rows] = await db_1.default.query('CALL sp_dashboard_productos_top(?, ?)', [idAsesor, meses]);
        return rows[0];
    }
    static async obtenerProductosMenosVendidos(idAsesor = null, meses = 3) {
        const [rows] = await db_1.default.query('CALL sp_productos_menos_vendidos(?, ?)', [idAsesor, meses]);
        return rows[0];
    }
    static async getTasaConversion(moneda = 'GLOBAL', idCliente = null, idAsesor = null) {
        const [rows] = await db_1.default.query('CALL sp_tasa_conversion(?, ?, ?)', [moneda, idCliente, idAsesor]);
        return rows[0];
    }
    static async obtenerProductosEstrella(idCliente = null, idAsesor = null) {
        const [rows] = await db_1.default.query('CALL sp_productos_estrella(?, ?)', [idCliente, idAsesor]);
        return rows[0];
    }
    static async obtenerTendenciaCotizaciones(moneda = 'GLOBAL', fechaInicio = null, fechaFin = null, idAsesor = null) {
        const [rows] = await db_1.default.query('CALL sp_tendencia_cotizaciones(?, ?, ?, ?)', [moneda, fechaInicio, fechaFin, idAsesor]);
        return rows[0];
    }
    static async obtenerEstadisticasGenerales(idAsesor = null) {
        const [rows] = await db_1.default.query('CALL sp_estadisticas_generales_mes(?)', [idAsesor]);
        return rows[0][0];
    }
}
exports.MetricaService = MetricaService;
