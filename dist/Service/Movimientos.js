"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MovimientoService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class MovimientoService {
    static async obtenerMov(pagina = 1, limite = 10) {
        const offset = (pagina - 1) * limite;
        const queryDatos = 'select * from verMovimientos limit ? offset ?';
        const [rows] = await db_1.default.query(queryDatos, [limite, offset]);
        const [totalRows] = await db_1.default.query('SELECT COUNT(*) as total FROM verMovimientos');
        const total = totalRows[0].total;
        return {
            movimientos: rows,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    static async registrarSalidaProducto(codigo, cantidad, destino, id_asesor, id_cliente, clienteNoRegistrado, motivoSalida, requestId) {
        const [rows] = await db_1.default.query('CALL sp_registrar_salida_producto(?, ?, ?, ?, ?, ?, ?, ?)', [
            codigo,
            cantidad,
            destino,
            id_asesor,
            id_cliente,
            clienteNoRegistrado,
            motivoSalida,
            requestId
        ]);
        const resultado = rows[0]?.[0];
        if (!resultado || Number(resultado.exito) !== 1) {
            throw new Error(resultado?.mensaje || 'No se pudo confirmar la salida.');
        }
        return resultado;
    }
    static async estadisticaMensual() {
        const query = `CALL  sp_estadisticas_mes_actual()`;
        const [rows] = await db_1.default.query(query);
        return rows[0];
    }
    static async consultarMov(busqueda, tipo, destino, fechaInicio, fechaFin, pagina = 1, limite = 10) {
        const offset = (pagina - 1) * limite;
        const [rows] = await db_1.default.query('CALL sp_consultar_movimientos(?, ?, ?, ?, ?, ?, ?)', [
            busqueda,
            tipo,
            destino,
            fechaInicio,
            fechaFin,
            limite,
            offset
        ]);
        const movi = rows[0];
        const total = rows[1][0].total;
        return {
            movi: movi,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    static async obtenerMovPorId(id) {
        const [rows] = await db_1.default.query('select * from verMovimientos where id_movimiento = ?', [id]);
        return rows[0];
    }
}
exports.MovimientoService = MovimientoService;
