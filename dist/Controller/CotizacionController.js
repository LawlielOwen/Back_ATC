"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CotizacionController = void 0;
const Cotizaciones_1 = require("../Service/Cotizaciones");
class CotizacionController {
    static async obtenerCots(req, res) {
        try {
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Cotizaciones_1.CotizacionService.obtenerCotizaciones(pagina, limite);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async crearCotizacion(req, res) {
        try {
            const cotizacionData = req.body;
            if (!cotizacionData.id_asesor) {
                return res.status(400).json({ error: 'El ID del asesor es obligatorio para generar la cotización.' });
            }
            if (!cotizacionData.detalles || cotizacionData.detalles.length === 0) {
                return res.status(400).json({ error: 'La cotización debe tener al menos un producto.' });
            }
            const resultado = await Cotizaciones_1.CotizacionService.guardarCotizacion(cotizacionData);
            res.status(200).json({
                mensaje: 'Cotización guardada con éxito',
                id_cotizacion: resultado.id,
                num_cotizacion: resultado.num_cotizacion
            });
        }
        catch (error) {
            console.error('Error al crear la cotización:', error);
            res.status(500).json({ error: 'Error interno del servidor al guardar la cotización' });
        }
    }
    static async modificarCotizacion(req, res) {
        try {
            const idCotizacion = parseInt(req.params.id);
            const cotizacionData = req.body;
            if (!idCotizacion || isNaN(idCotizacion)) {
                return res.status(400).json({ error: 'ID de cotización inválido o no proporcionado' });
            }
            if (!cotizacionData.detalles || cotizacionData.detalles.length === 0) {
                return res.status(400).json({ error: 'La cotización debe tener al menos un producto' });
            }
            const resultado = await Cotizaciones_1.CotizacionService.modificarCotizacion(idCotizacion, cotizacionData);
            res.status(200).json(resultado);
        }
        catch (error) {
            console.error('Error al modificar la cotización:', error);
            res.status(500).json({ error: 'Error interno del servidor al modificar la cotización' });
        }
    }
    static async convertirCotizacion(req, res) {
        try {
            const idCotizacion = parseInt(req.params.id);
            const { orden_compra } = req.body;
            if (!idCotizacion || isNaN(idCotizacion)) {
                return res.status(400).json({ error: 'ID de cotización inválido o no proporcionado' });
            }
            if (!orden_compra || typeof orden_compra !== 'string') {
                return res.status(400).json({ error: 'El número de orden de compra es obligatorio y debe ser una cadena de texto' });
            }
            const usuario = req.usuario;
            const esCotizadorOAdmin = usuario?.Rol === 'Cotizador' || usuario?.Rol === 'Administrador';
            if (!esCotizadorOAdmin) {
                const cotizacionActual = await Cotizaciones_1.CotizacionService.obtenerCotizacionId(idCotizacion);
                if (!cotizacionActual) {
                    return res.status(404).json({ error: 'Cotización no encontrada' });
                }
                if (cotizacionActual.id_asesor !== usuario?.id) {
                    return res.status(403).json({ error: 'No tienes permiso para aceptar esta cotización.' });
                }
            }
            const resultado = await Cotizaciones_1.CotizacionService.convertirAPedido(idCotizacion, orden_compra);
            res.status(200).json(resultado);
        }
        catch (error) {
            console.error('Error al convertir cotización:', error);
            if (error.message && error.message.startsWith('Error:')) {
                return res.status(400).json({ error: error.message });
            }
            res.status(500).json({ error: 'Error interno del servidor al convertir la cotización' });
        }
    }
    static async cancelarCot(req, res) {
        const id = parseInt(req.params.id);
        try {
            const usuario = req.usuario;
            const esCotizadorOAdmin = usuario?.Rol === 'Cotizador' || usuario?.Rol === 'Administrador';
            if (!esCotizadorOAdmin) {
                const cotizacionActual = await Cotizaciones_1.CotizacionService.obtenerCotizacionId(id);
                if (!cotizacionActual) {
                    return res.status(404).json({ error: 'Cotización no encontrada' });
                }
                if (cotizacionActual.id_asesor !== usuario?.id) {
                    return res.status(403).json({ error: 'No tienes permiso para cancelar esta cotización.' });
                }
            }
            const result = await Cotizaciones_1.CotizacionService.cancelarCotizacion(id);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async obtenerCotId(req, res) {
        try {
            const id = parseInt(req.params.id);
            const result = await Cotizaciones_1.CotizacionService.obtenerCotizacionId(id);
            if (result) {
                res.status(200).json(result);
            }
            else {
                res.status(404).json({ error: 'Cotizacion no encontrada' });
            }
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async contarCot(req, res) {
        try {
            const result = await Cotizaciones_1.CotizacionService.cotizacionesMensuales();
            if (result) {
                res.status(200).json(result);
            }
            else {
                res.status(404).json({ error: 'Cotizaciones no encontradas' });
            }
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async buscaryfiltrar(req, res) {
        try {
            const busqueda = req.query.busqueda || '';
            const estatus = req.query.estatus ? parseInt(req.query.estatus) : -1;
            const fechaInicio = req.query.fechaInicio || null;
            const fechaFin = req.query.fechaFin || null;
            const ordenTotal = req.query.ordenTotal || null;
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 9;
            const idAsesor = req.usuario?.id;
            const rol = req.usuario?.Rol;
            const result = await Cotizaciones_1.CotizacionService.BuscaryFiltrar(busqueda, estatus, fechaInicio, fechaFin, ordenTotal, pagina, limite, idAsesor, rol);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async consultarProductoParaCotizacion(req, res) {
        try {
            const busqueda = req.query.busqueda;
            if (!busqueda) {
                return res.status(400).json({ error: 'El término de búsqueda es obligatorio' });
            }
            const id_proveedor = req.query.proveedor ? parseInt(req.query.proveedor) : null;
            const resultados = await Cotizaciones_1.CotizacionService.buscarProductos(busqueda, id_proveedor);
            res.status(200).json({
                productos: resultados
            });
        }
        catch (error) {
            console.error('Error al buscar productos para cotizar:', error);
            res.status(500).json({ error: 'Error interno del servidor al buscar el producto' });
        }
    }
    static async descargarPDF(req, res) {
        try {
            const idCotizacion = req.params.id;
            const pdfBuffer = await Cotizaciones_1.CotizacionService.generarPDFCotizacion(idCotizacion);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="Cotizacion_${idCotizacion}.pdf"`);
            res.setHeader('Content-Length', pdfBuffer.length);
            res.end(pdfBuffer);
        }
        catch (error) {
            console.error('Error generando PDF:', error);
            res.status(500).json({ error: 'Error al generar el documento PDF' });
        }
    }
    static async vincularCliente(req, res) {
        try {
            const id_cotizacion = parseInt(req.params.id);
            const { id_cliente } = req.body;
            if (isNaN(id_cotizacion)) {
                return res.status(400).json({ error: 'El ID de la cotización no es válido.' });
            }
            if (!id_cliente || isNaN(parseInt(id_cliente))) {
                return res.status(400).json({ error: 'Se requiere un ID de cliente válido para vincular.' });
            }
            const result = await Cotizaciones_1.CotizacionService.vincularCliente(id_cotizacion, parseInt(id_cliente));
            return res.status(200).json(result);
        }
        catch (error) {
            console.error('Error al vincular cliente a la cotización:', error);
            return res.status(500).json({ error: 'Error interno del servidor al vincular el cliente.' });
        }
    }
}
exports.CotizacionController = CotizacionController;
