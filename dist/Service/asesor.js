"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AsesorService = void 0;
const db_1 = __importDefault(require("../Config/db"));
const bcrypt_1 = __importDefault(require("bcrypt"));
class AsesorService {
    static async obtenerAsesores() {
        const rows = await db_1.default.query('select * from verAsesores');
        return rows[0];
    }
    static async obtenerAsesoresRol(Rol) {
        let query = 'SELECT * FROM verAsesores';
        let params = [];
        if (Rol) {
            query += ' WHERE rol = ?';
            params.push(Rol);
        }
        const rows = await db_1.default.query(query, params);
        return rows[0];
    }
    static async agregarAsesor(asesor) {
        const connection = await db_1.default.getConnection();
        try {
            const saltRounds = 10;
            const hashedPassword = await bcrypt_1.default.hash(asesor.contra, saltRounds);
            await connection.query(`CALL sp_agregar_asesor(?, ?, ?, ?, ?, ?, ?, ?, ?, @p_mensaje)`, [
                asesor.Nombre,
                asesor.app,
                asesor.apm,
                asesor.telefono,
                hashedPassword,
                asesor.Rol,
                asesor.Fecha_nacimiento,
                asesor.Fecha_contratacion,
                asesor.Correo
            ]);
            const [results] = await connection.query('SELECT @p_mensaje AS mensaje');
            const mensaje = results[0].mensaje;
            if (mensaje && mensaje.startsWith('Error:')) {
                throw new Error(mensaje);
            }
            return { mensaje };
        }
        finally {
            connection.release();
        }
    }
    static async modificarAsesor(id, asesor) {
        const connection = await db_1.default.getConnection();
        try {
            await connection.query(`CALL sp_modificar_asesor(?, ?, ?, ?, ?, ?, ?, ?, ?, @p_mensaje)`, [
                id,
                asesor.Nombre,
                asesor.app,
                asesor.apm,
                asesor.telefono,
                asesor.Rol,
                asesor.Fecha_nacimiento,
                asesor.Fecha_contratacion,
                asesor.Correo
            ]);
            const [results] = await connection.query('SELECT @p_mensaje AS mensaje');
            const mensaje = results[0].mensaje;
            if (mensaje && mensaje.startsWith('Error:')) {
                throw new Error(mensaje);
            }
            return { mensaje };
        }
        finally {
            connection.release();
        }
    }
    static async eliminarAsesor(id) {
        const connection = await db_1.default.getConnection();
        try {
            // Llamamos al SP de eliminación pasando solo el ID
            await connection.query(`CALL sp_eliminar_asesor(?, @p_mensaje)`, [id]);
            // Recuperamos el mensaje de salida
            const [results] = await connection.query('SELECT @p_mensaje AS mensaje');
            const mensaje = results[0].mensaje;
            if (mensaje && mensaje.startsWith('Error:')) {
                throw new Error(mensaje);
            }
            return { mensaje };
        }
        finally {
            connection.release();
        }
    }
    static async buscarAsesores(busqueda = '', estatus = -1, limite = 10, offset = 0) {
        const connection = await db_1.default.getConnection();
        try {
            const [results] = await connection.query(`CALL sp_buscar_asesores(?, ?, ?, ?)`, [busqueda, estatus, limite, offset]);
            const asesores = results[0];
            const total_registros = results[1][0].total_registros;
            return {
                a: asesores,
                total: total_registros
            };
        }
        finally {
            connection.release();
        }
    }
    static async cantidadAsesoresActivos() {
        const [rows] = await db_1.default.query('SELECT COUNT(*) AS total FROM asesores WHERE Estatus = 1');
        return rows[0].total;
    }
    static async registroAsesor(asesor) {
        const connection = await db_1.default.getConnection();
        try {
            const saltRounds = 10;
            const hashedPassword = await bcrypt_1.default.hash(asesor.Contra, saltRounds);
            await connection.query(`CALL sp_registro(?, ?, ?, ?, ?, ?, ?, @p_mensaje)`, [
                asesor.Nombre,
                asesor.app,
                asesor.apm,
                asesor.Telefono,
                hashedPassword,
                asesor.Fecha_nacimiento,
                asesor.Correo
            ]);
            const [results] = await connection.query('SELECT @p_mensaje AS mensaje');
            const mensaje = results[0].mensaje;
            if (mensaje && mensaje.startsWith('Error:')) {
                throw new Error(mensaje);
            }
            return { mensaje };
        }
        finally {
            connection.release();
        }
    }
    static async obtenerConsecutivoGlobal() {
        const [rows] = await db_1.default.query('SELECT consecutivo FROM consecutivo_folios WHERE id = 1');
        return rows[0].consecutivo;
    }
    static async actualizarConsecutivoGlobal(nuevoConsecutivo) {
        const [result] = await db_1.default.query('UPDATE consecutivo_folios SET consecutivo = ? WHERE id = 1', [nuevoConsecutivo]);
        return result.affectedRows > 0;
    }
    static async verificarFolioGlobalExistente(numeroCandidato) {
        const numeroFormateado = numeroCandidato < 1000
            ? String(numeroCandidato).padStart(3, '0')
            : String(numeroCandidato);
        const folioCandidato = `C-${numeroFormateado}`;
        const [rows] = await db_1.default.query(`SELECT id, fecha, Estatus FROM cotizaciones 
         WHERE num_cotizacion = ? AND YEAR(fecha) = YEAR(CURDATE()) 
         LIMIT 1`, [folioCandidato]);
        return {
            folio: folioCandidato,
            existe: rows.length > 0,
            cotizacionExistente: rows.length > 0 ? rows[0] : null
        };
    }
}
exports.AsesorService = AsesorService;
