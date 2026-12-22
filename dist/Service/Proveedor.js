"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProveedorService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class ProveedorService {
    static async registrarPedido(id_asesor, id_proveedor, fecha, productos) {
        const productosString = JSON.stringify(productos);
        const [rows] = await db_1.default.query('CALL sp_crear_pedido_proveedor(?, ?, ?, ?)', [
            id_asesor,
            id_proveedor,
            fecha,
            productosString
        ]);
        return rows;
    }
    static async recibirPedido(id_pedido, id_asesor) {
        const [rows] = await db_1.default.query('CALL sp_recibir_pedido_completo(?, ?)', [
            id_pedido,
            id_asesor
        ]);
        return rows;
    }
    static async recibirPedidoIncidencia(id_pedido, id_asesor, productos) {
        const productosString = JSON.stringify(productos);
        const [rows] = await db_1.default.query('CALL sp_recibir_pedido_incidencias(?, ?, ?)', [
            id_pedido,
            id_asesor,
            productosString
        ]);
        return rows;
    }
    static async consultarPedidos(busqueda, id_proveedor, estatus, fechaInicio, fechaFin, pagina = 1, limite = 10) {
        const [rows] = await db_1.default.query('CALL  sp_consultar_pedidos(?, ?, ?, ?, ?, ?, ?)', [
            busqueda,
            id_proveedor,
            estatus,
            fechaInicio,
            fechaFin,
            pagina,
            limite
        ]);
        const ped = rows[0];
        const total = rows[1][0].total;
        return {
            pedidos: ped,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    static async consultarDetallesPedido(id_pedido) {
        const [rows] = await db_1.default.query('SELECT * FROM verDetallesPedidoProveedor WHERE id_pedido = ?', [id_pedido]);
        return rows;
    }
    static async obtenerEstadisticasPedidos(anio = null) {
        const anioConsulta = anio || new Date().getFullYear();
        const [rows] = await db_1.default.query('CALL sp_contar_estatus_pedidos(?)', [anioConsulta]);
        return rows[0];
    }
    static async consultarIncidentePedido(id_pedido) {
        const [rows] = await db_1.default.query('SELECT * FROM verIncidentes WHERE id_pedido = ?', [id_pedido]);
        return rows;
    }
    static async consultarProducto(codigo, id_proveedor = null) {
        const codigoLimpio = codigo.trim();
        const [rows] = await db_1.default.query('call sp_buscar_producto_para_pedido(?, ?)', [codigoLimpio, id_proveedor]);
        return rows[0];
    }
}
exports.ProveedorService = ProveedorService;
