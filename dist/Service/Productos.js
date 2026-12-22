"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductoService = void 0;
const db_1 = __importDefault(require("../Config/db"));
class ProductoService {
    static async agregarProducto(p) {
        const { Nombre, Descripcion, ExtraDescripcion, Precio, Codigo_numeral, Codigo_japon, id_estanteria, id_caja, Stock, Apartado, id_marca } = p;
        try {
            const [rows] = await db_1.default.query('CALL sp_agregar_producto(?,?,?,?,?,?,?,?,?,?,?)', [
                Nombre,
                Descripcion,
                ExtraDescripcion || null,
                Precio,
                Codigo_numeral,
                Codigo_japon,
                id_estanteria,
                id_caja,
                Stock || 0,
                Apartado || 0,
                id_marca
            ]);
            return rows;
        }
        catch (error) {
            if (error.sqlMessage &&
                error.sqlMessage.includes('Error:')) {
                throw new Error(error.sqlMessage);
            }
            throw new Error('Error al registrar el producto en la base de datos.');
        }
    }
    static async modificarProducto(id, p) {
        const { Nombre, Descripcion, ExtraDescripcion, Precio, Codigo_numeral, Codigo_japon, id_estanteria, id_caja, Stock, Apartado, id_marca } = p;
        try {
            const [rows] = await db_1.default.query('CALL sp_modificar_producto(?,?,?,?,?,?,?,?,?,?,?,?)', [
                id,
                Nombre,
                Descripcion,
                ExtraDescripcion || null,
                Precio,
                Codigo_numeral,
                Codigo_japon,
                id_estanteria,
                id_caja,
                Stock || 0,
                Apartado || 0,
                id_marca
            ]);
            return rows;
        }
        catch (error) {
            if (error.sqlMessage &&
                error.sqlMessage.includes('Error:')) {
                throw new Error(error.sqlMessage);
            }
            throw new Error('Error al modificar el producto en la base de datos.');
        }
    }
    static async obtenerProductos(pagina = 1, limite = 6) {
        const offset = (pagina - 1) * limite;
        const queryDatos = 'select * from verProductos limit ? offset ?';
        const [rows] = await db_1.default.query(queryDatos, [limite, offset]);
        const [totalRows] = await db_1.default.query('SELECT COUNT(*) as total FROM verProductos');
        const total = totalRows[0].total;
        return {
            productos: rows,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    static async obtenerProductoPorId(id) {
        const [rows] = await db_1.default.query('SELECT * FROM verProductos WHERE id = ?', [id]);
        if (!rows || rows.length === 0)
            return null;
        const producto = rows[0];
        const [reservasRows] = await db_1.default.query(`
        SELECT 
            IFNULL(SUM(CASE WHEN id_pedido IS NOT NULL THEN cantidad_reservada ELSE 0 END), 0) AS asignado,
            IFNULL(SUM(CASE WHEN id_pedido IS NULL THEN cantidad_reservada ELSE 0 END), 0) AS no_asignado
        FROM reservas_stock
        WHERE id_producto = ? AND estatus = 'activa'
    `, [id]);
        const asignado = Number(reservasRows[0].asignado) || 0;
        const noAsignado = Number(reservasRows[0].no_asignado) || 0;
        const totalApartado = asignado + noAsignado;
        return {
            ...producto,
            Apartado: totalApartado,
            ApartadoComprometido: asignado,
            ApartadoLibre: noAsignado
        };
    }
    static async eliminarProducto(id) {
        const [rows] = await db_1.default.query('call sp_eliminar_producto(?)', [id]);
        return rows;
    }
    static async buscaryfiltrarProducto(busqueda, estatus, marca, pagina = 1, limite = 7) {
        const offset = (pagina - 1) * limite;
        const [rows] = await db_1.default.query('CALL sp_buscar_productos(?, ?, ?, ?, ?)', [
            busqueda,
            estatus,
            marca,
            limite,
            offset
        ]);
        const productos = rows[0];
        const total = rows[1][0].total;
        return {
            productos: productos,
            total: total,
            paginas: Math.ceil(total / limite),
            paginaActual: pagina
        };
    }
    static async activarProducto(id) {
        const [rows] = await db_1.default.query('call sp_activar_producto(?)', [id]);
        return rows;
    }
    static async countProductosStock() {
        const [rows] = await db_1.default.query('SELECT COUNT(*) AS total_stock FROM verProductos WHERE Estatus = 1;');
        return rows[0];
    }
    static async buscarProductoPorCodigo(termino) {
        const [rows] = await db_1.default.query('CALL sp_buscar_producto_por_codigo(?)', [termino]);
        return rows[0];
    }
    static async registrarEntradaProducto(codigo, cantidad, destino, id_asesor, requestId) {
        const [rows] = await db_1.default.query('CALL sp_registrar_entrada_producto(?, ?, ?, ?, ?)', [
            codigo,
            cantidad,
            destino,
            id_asesor,
            requestId
        ]);
        return rows;
    }
    static async obtenerEstanterias() {
        const [rows] = await db_1.default.query(`
        SELECT
            id,
            codigo,
            descripcion
        FROM estanterias
        WHERE estatus = 1
        ORDER BY CAST(codigo AS UNSIGNED), codigo
    `);
        return rows;
    }
    static async obtenerCajas() {
        const [rows] = await db_1.default.query(`
        SELECT
            id,
            codigo,
            descripcion
        FROM cajas
        WHERE estatus = 1
        ORDER BY codigo
    `);
        return rows;
    }
    static async agregarEstanteria(codigo, descripcion) {
        const connection = await db_1.default.getConnection();
        try {
            await connection.query('CALL sp_agregar_estanteria(?, ?, @p_mensaje)', [
                codigo.trim(),
                descripcion?.trim() || null
            ]);
            const [rows] = await connection.query('SELECT @p_mensaje AS mensaje');
            return rows[0]?.mensaje;
        }
        finally {
            connection.release();
        }
    }
    static async desactivarEstanteria(idEstanteria) {
        const connection = await db_1.default.getConnection();
        try {
            await connection.query('CALL sp_desactivar_estanteria(?, @p_mensaje)', [idEstanteria]);
            const [rows] = await connection.query('SELECT @p_mensaje AS mensaje');
            return rows[0]?.mensaje;
        }
        finally {
            connection.release();
        }
    }
    static async agregarCaja(codigo, descripcion) {
        const connection = await db_1.default.getConnection();
        try {
            await connection.query('CALL sp_agregar_caja(?, ?, @p_mensaje)', [
                codigo.trim().toUpperCase(),
                descripcion?.trim() || null
            ]);
            const [rows] = await connection.query('SELECT @p_mensaje AS mensaje');
            return rows[0]?.mensaje;
        }
        finally {
            connection.release();
        }
    }
    static async desactivarCaja(idCaja) {
        const connection = await db_1.default.getConnection();
        try {
            await connection.query('CALL sp_desactivar_caja(?, @p_mensaje)', [idCaja]);
            const [rows] = await connection.query('SELECT @p_mensaje AS mensaje');
            return rows[0]?.mensaje;
        }
        finally {
            connection.release();
        }
    }
    static async consultarUbicaciones(tipo, estatus, pagina, limite) {
        try {
            const [rows] = await db_1.default.query('CALL sp_consultar_ubicaciones(?, ?, ?, ?)', [
                tipo,
                estatus,
                pagina,
                limite
            ]);
            const ubicaciones = rows[0] || [];
            const paginacion = rows[1]?.[0] || {
                total: 0,
                pagina,
                limite,
                total_paginas: 0
            };
            return {
                ubicaciones,
                paginacion
            };
        }
        catch (error) {
            if (error.sqlMessage &&
                error.sqlMessage.includes('Error:')) {
                throw new Error(error.sqlMessage);
            }
            throw new Error('Error al consultar las ubicaciones.');
        }
    }
}
exports.ProductoService = ProductoService;
