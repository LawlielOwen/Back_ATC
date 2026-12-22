"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DemoService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class DemoService {
    // Consultar y filtrar con paginación
    static async consultarDemos(busqueda, estatus, marca, pagina = 1, limite = 10) {
        const offset = (pagina - 1) * limite;
        const [rows] = await db_1.default.query('CALL sp_buscar_demos(?, ?, ?, ?, ?)', [
            busqueda,
            estatus,
            marca,
            limite,
            offset
        ]);
        const demos = rows[0];
        const total = rows[1][0].total;
        return {
            demos: demos,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    // Agregar nuevo demo
    static async agregarDemo(data) {
        const [result] = await db_1.default.query('CALL sp_agregar_demo(?, ?, ?, ?, ?)', [
            data.nombre_modelo,
            data.descripcion,
            data.numero_serie,
            data.id_marca,
            data.stock
        ]);
        return result[0];
    }
    // Modificar demo existente
    static async modificarDemo(id, data) {
        const [result] = await db_1.default.query('CALL sp_modificar_demo(?, ?, ?, ?, ?, ?)', [
            id,
            data.nombre_modelo,
            data.descripcion,
            data.numero_serie,
            data.id_marca,
            data.stock
        ]);
        return result[0];
    }
    // Dar de baja (Estatus 0)
    static async eliminarDemo(id) {
        const [result] = await db_1.default.query('CALL sp_eliminar_demo(?)', [id]);
        return result[0];
    }
    // Reactivar demo
    static async activarDemo(id) {
        const [result] = await db_1.default.query('CALL sp_activar_demo(?)', [id]);
        return result[0];
    }
    static async buscarDemoParaVisita(busqueda, id_marca = null) {
        const [rows] = await db_1.default.query('CALL sp_buscar_demo_para_visita(?, ?)', [
            busqueda,
            id_marca
        ]);
        return rows[0];
    }
    static async registrarEntrada(codigo, cantidad, id_asesor, requestId) {
        const [result] = await db_1.default.query('CALL sp_registrar_entrada_demo(?, ?, ?, ?)', [
            codigo,
            cantidad,
            id_asesor,
            requestId
        ]);
        return result[0];
    }
}
exports.DemoService = DemoService;
