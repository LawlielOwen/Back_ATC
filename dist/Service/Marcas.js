"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarcaService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class MarcaService {
    static async obtenerMarcasActivas(busqueda = null) {
        const rows = await db_1.default.query('CALL sp_listar_marcas_activas(?)', [busqueda]);
        return rows[0][0];
    }
    static async obtenerMarcasConConteos(busqueda, estatus, limite, offset) {
        const rows = await db_1.default.query('CALL sp_marcas_con_conteos(?, ?, ?, ?)', [busqueda, estatus, limite, offset]);
        return {
            marcas: rows[0][0],
            total: rows[0][1][0].total
        };
    }
    static async agregarMarca(nombre) {
        await db_1.default.query('CALL sp_agregar_marca(?, @mensaje)', [nombre]);
        const [result] = await db_1.default.query('SELECT @mensaje AS mensaje');
        return result[0].mensaje;
    }
    static async modificarMarca(id, nombre) {
        await db_1.default.query('CALL sp_modificar_marca(?, ?, @mensaje)', [id, nombre]);
        const [result] = await db_1.default.query('SELECT @mensaje AS mensaje');
        return result[0].mensaje;
    }
    static async eliminarMarca(id) {
        await db_1.default.query('CALL sp_eliminar_marca(?, @mensaje)', [id]);
        const [result] = await db_1.default.query('SELECT @mensaje AS mensaje');
        return result[0].mensaje;
    }
    static async activarMarca(id) {
        await db_1.default.query('CALL sp_activar_marca(?, @mensaje)', [id]);
        const [result] = await db_1.default.query('SELECT @mensaje AS mensaje');
        return result[0].mensaje;
    }
}
exports.MarcaService = MarcaService;
