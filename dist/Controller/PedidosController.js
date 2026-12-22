"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PedidoController = void 0;
const Pedidos_1 = require("../Service/Pedidos");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
class PedidoController {
    static async buscarYFiltrar(req, res) {
        try {
            const busqueda = req.query.busqueda || '';
            const estatus = req.query.estatus ? parseInt(req.query.estatus) : -1;
            const fechaInicio = req.query.fechaInicio || null;
            const fechaFin = req.query.fechaFin || null;
            const idAsesor = req.query.id_asesor ? parseInt(req.query.id_asesor) : null;
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Pedidos_1.PedidoService.buscarYFiltrar(busqueda, estatus, fechaInicio, fechaFin, idAsesor, pagina, limite);
            return res.status(200).json(result);
        }
        catch (error) {
            console.error('Error en buscarYFiltrar pedidos:', error);
            return res.status(500).json({ error: 'Error interno del servidor al obtener los pedidos.' });
        }
    }
    static async obtenerDetalles(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (isNaN(id_pedido)) {
                return res.status(400).json({ error: 'El ID del pedido no es válido.' });
            }
            const detalles = await Pedidos_1.PedidoService.obtenerDetallesPorId(id_pedido);
            return res.status(200).json(detalles);
        }
        catch (error) {
            console.error('Error en obtenerDetalles:', error);
            return res.status(500).json({ error: 'Error interno al cargar los detalles del pedido.' });
        }
    }
    // 3. Subir Factura Física
    static async subirFactura(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (!req.file) {
                return res.status(400).json({ error: 'No se ha detectado ningún archivo de factura para subir.' });
            }
            if (isNaN(id_pedido)) {
                fs_1.default.unlinkSync(req.file.path);
                return res.status(400).json({ error: 'El ID del pedido no es válido.' });
            }
            const nombre_factura = req.file.originalname;
            const factura_ruta = `uploads/recibos/${req.file.filename}`;
            const { mensaje, ruta_anterior } = await Pedidos_1.PedidoService.subirFactura(id_pedido, nombre_factura, factura_ruta);
            if (ruta_anterior && ruta_anterior !== '') {
                const rutaAbsolutaAnterior = path_1.default.join(process.cwd(), ruta_anterior);
                if (fs_1.default.existsSync(rutaAbsolutaAnterior)) {
                    fs_1.default.unlinkSync(rutaAbsolutaAnterior);
                }
            }
            return res.status(200).json({ mensaje, ruta: factura_ruta });
        }
        catch (error) {
            console.error('Error en subirFactura:', error);
            if (req.file && fs_1.default.existsSync(req.file.path)) {
                fs_1.default.unlinkSync(req.file.path);
            }
            if (error.message && error.message.includes('FORMATO_INVALIDO')) {
                return res.status(400).json({ error: 'Solo se permite subir archivos PDF.' });
            }
            if (error.message === 'File too large') {
                return res.status(400).json({ error: 'El archivo es demasiado grande. El máximo es 5MB.' });
            }
            if (error.message && error.message.startsWith('Error:')) {
                return res.status(400).json({ error: error.message.replace('Error: ', '') });
            }
            return res.status(500).json({ error: 'Error interno del servidor al procesar la factura.' });
        }
    }
    // 4. Cancelar Pedido
    static async cancelarPedido(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (isNaN(id_pedido)) {
                return res.status(400).json({ error: 'El ID del pedido no es válido.' });
            }
            const mensaje = await Pedidos_1.PedidoService.cancelarPedido(id_pedido);
            return res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error('Error en cancelarPedido:', error);
            if (error.message && error.message.startsWith('Error:')) {
                return res.status(400).json({ error: error.message.replace('Error: ', '') });
            }
            return res.status(500).json({ error: 'Error interno del servidor al cancelar el pedido.' });
        }
    }
    // 5. Aceptar Pedido (Validando Stock)
    static async aceptarPedido(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (isNaN(id_pedido)) {
                return res.status(400).json({ error: 'El ID del pedido no es válido.' });
            }
            const mensaje = await Pedidos_1.PedidoService.aceptarPedido(id_pedido);
            return res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error('Error en aceptarPedido:', error);
            if (error.message && error.message.startsWith('Error:')) {
                return res.status(400).json({ error: error.message.replace('Error: ', '') });
            }
            return res.status(500).json({ error: 'Error interno del servidor al aceptar el pedido.' });
        }
    }
    static async contarPedidos(req, res) {
        try {
            const estadisticas = await Pedidos_1.PedidoService.contarPedidos();
            return res.status(200).json(estadisticas);
        }
        catch (error) {
            console.error('Error en contarPedidos:', error);
            return res.status(500).json({ error: 'Error interno al obtener los contadores de pedidos.' });
        }
    }
    static async pagarConCredito(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (isNaN(id_pedido)) {
                return res.status(400).json({ error: 'Se requiere un ID de pedido válido.' });
            }
            const mensaje = await Pedidos_1.PedidoService.pagarPedidoConCredito(id_pedido);
            const esExito = mensaje.toLowerCase().startsWith('cobro exitoso');
            if (!esExito) {
                return res.status(400).json({ error: mensaje });
            }
            return res.status(200).json({ mensaje: mensaje });
        }
        catch (error) {
            console.error('Error en el controlador al pagar pedido con crédito:', error);
            return res.status(500).json({ error: 'Error interno del servidor al procesar el pago con crédito.' });
        }
    }
    static async crearPedidoDirecto(req, res) {
        try {
            const { id_cliente, id_asesor, orden_compra, moneda, tipo_cambio, vigencia_dias, detalles, requestId } = req.body;
            if (!id_cliente) {
                return res.status(400).json({
                    error: 'Debes indicar el cliente del pedido.'
                });
            }
            if (!id_asesor) {
                return res.status(400).json({
                    error: 'Debes indicar el asesor del pedido.'
                });
            }
            if (!Array.isArray(detalles) || detalles.length === 0) {
                return res.status(400).json({
                    error: 'El pedido debe tener al menos un producto.'
                });
            }
            if (!requestId || typeof requestId !== 'string' || requestId.trim().length !== 36) {
                return res.status(400).json({
                    error: 'El identificador único de la operación no es válido.'
                });
            }
            const result = await Pedidos_1.PedidoService.crearPedidoDirecto(Number(id_cliente), Number(id_asesor), orden_compra || null, moneda || 'MONEDA NACIONAL', Number(tipo_cambio) || 1, Number(vigencia_dias) || 15, detalles, requestId.trim());
            if (result.id_pedido === -1) {
                return res.status(400).json({
                    error: result.mensaje
                });
            }
            return res.status(201).json(result);
        }
        catch (error) {
            console.error('Error en crearPedidoDirecto:', error);
            return res.status(500).json({
                error: 'Error interno del servidor al crear el pedido.'
            });
        }
    }
    static async reembolsarPedido(req, res) {
        try {
            const id_pedido = parseInt(req.params.id);
            if (isNaN(id_pedido)) {
                return res.status(400).json({ error: 'El ID del pedido no es válido.' });
            }
            const mensaje = await Pedidos_1.PedidoService.reembolsarPedido(id_pedido);
            return res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error('Error en reembolsarPedido:', error);
            if (error.message && error.message.startsWith('Error:')) {
                return res.status(400).json({ error: error.message.replace('Error: ', '') });
            }
            return res.status(500).json({ error: 'Error interno del servidor al procesar el reembolso del pedido.' });
        }
    }
    static async modificarPedido(req, res) {
        try {
            const { id } = req.params;
            const { orden_compra, detalles } = req.body;
            if (!id || isNaN(Number(id))) {
                return res.status(400).json({ error: 'ID de pedido inválido.' });
            }
            if (!Array.isArray(detalles) || detalles.length === 0) {
                return res.status(400).json({ error: 'El pedido debe tener al menos un producto.' });
            }
            const result = await Pedidos_1.PedidoService.modificarPedido(Number(id), orden_compra || null, detalles);
            if (result.error) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(200).json({ message: result.mensaje });
        }
        catch (error) {
            console.error('Error en modificarPedido:', error);
            return res.status(500).json({ error: 'Error interno del servidor al modificar el pedido.' });
        }
    }
}
exports.PedidoController = PedidoController;
