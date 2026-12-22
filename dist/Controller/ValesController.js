"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValeController = void 0;
const Vales_1 = require("../Service/Vales");
const server_1 = require("../server");
class ValeController {
    static responderErrorVale(res, error) {
        if (error?.sqlState === '45000') {
            return res.status(409).json({ error: error.sqlMessage || error.message });
        }
        console.error(error);
        return res.status(500).json({ error: 'Error interno del servidor al procesar el vale' });
    }
    static errorDeResultado(result) {
        const mensaje = result?.[0]?.[0]?.mensaje ?? result?.mensaje;
        return typeof mensaje === 'string' && /^error/i.test(mensaje) ? mensaje : null;
    }
    static async cotizacionesDisponiblesVale(req, res) {
        const idAsesor = Number(req.query.id_asesor);
        if (!Number.isSafeInteger(idAsesor) || idAsesor <= 0) {
            return res.status(400).json({ error: 'Se requiere un id_asesor valido' });
        }
        try {
            return res.status(200).json(await Vales_1.ValeService.cotizacionesDisponiblesVale(idAsesor));
        }
        catch (error) {
            return ValeController.responderErrorVale(res, error);
        }
    }
    static async productosCotizacionVale(req, res) {
        const idAsesor = Number(req.query.id_asesor);
        if (!Number.isSafeInteger(idAsesor) || idAsesor <= 0) {
            return res.status(400).json({ error: 'Se requiere un id_asesor valido' });
        }
        const idCotizacion = Number(req.params.id_cotizacion);
        if (!Number.isSafeInteger(idCotizacion) || idCotizacion <= 0) {
            return res.status(400).json({ error: 'ID de cotizacion no valido' });
        }
        try {
            return res.status(200).json(await Vales_1.ValeService.productosCotizacionVale(idCotizacion, idAsesor));
        }
        catch (error) {
            return ValeController.responderErrorVale(res, error);
        }
    }
    static async solicitarValeDesdeCotizacion(req, res) {
        const idAsesor = Number(req.body?.id_asesor);
        if (!Number.isSafeInteger(idAsesor) || idAsesor <= 0) {
            return res.status(400).json({ error: 'Se requiere un id_asesor valido' });
        }
        const idCotizacion = Number(req.body?.id_cotizacion);
        if (!Number.isSafeInteger(idCotizacion) || idCotizacion <= 0) {
            return res.status(400).json({ error: 'El ID de cotizacion es obligatorio y debe ser valido' });
        }
        try {
            const result = await Vales_1.ValeService.solicitarValeDesdeCotizacion(idCotizacion, idAsesor);
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('nueva_notificacion', {
                titulo: 'Nueva Solicitud', mensaje: 'Se ha solicitado un vale desde una cotizacion.'
            });
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            return res.status(201).json(result);
        }
        catch (error) {
            return ValeController.responderErrorVale(res, error);
        }
    }
    static async getVales(req, res) {
        try {
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Vales_1.ValeService.obtenerVal(pagina, limite);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async getEstadisticas(req, res) {
        try {
            const id_asesor = req.query.id ? parseInt(req.query.id) : 0;
            const rol = req.query.rol ? req.query.rol : '';
            const result = await Vales_1.ValeService.contarVales(id_asesor, rol);
            if (result && result.length > 0) {
                res.status(200).json(result[0]);
            }
            else {
                res.status(404).json({ error: 'Vales no encontrados' });
            }
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async solicitarVale(req, res) {
        try {
            const { id_asesor, id_cliente, id_pedido, productos } = req.body;
            if (!id_asesor || !id_cliente || !id_pedido || !Array.isArray(productos) || productos.length === 0) {
                return res.status(400).json({ error: 'Los campos de asesor, cliente, pedido y productos son obligatorios' });
            }
            if (!productos.every((p) => Number.isSafeInteger(Number(p.piezas)) && Number(p.piezas) > 0)) {
                return res.status(400).json({ error: 'Las cantidades deben ser enteros mayores a cero' });
            }
            const result = await Vales_1.ValeService.solicitarVale(id_asesor, id_cliente, id_pedido, productos);
            const errorResultado = ValeController.errorDeResultado(result);
            if (errorResultado)
                return res.status(409).json({ error: errorResultado });
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('nueva_notificacion', {
                titulo: 'Nueva Solicitud',
                mensaje: 'Se ha generado una nueva solicitud de vale de salida.'
            });
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            return res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            return ValeController.responderErrorVale(res, error);
        }
    }
    static async aceptaVale(req, res) {
        try {
            const { id, comentarios, id_asesor, detalles } = req.body;
            if (!id) {
                return res.status(400).json({ error: 'El ID del vale es obligatorio' });
            }
            const result = await Vales_1.ValeService.autorizarVale(id, comentarios, detalles);
            const errorResultado = ValeController.errorDeResultado(result);
            if (errorResultado)
                return res.status(409).json({ error: errorResultado });
            if (id_asesor) {
                server_1.io.to(`usuario_${id_asesor}`).emit('nueva_notificacion', {
                    titulo: 'Vale Aceptado',
                    mensaje: `Tu vale VS-${id} ha sido autorizado.`
                });
                server_1.io.to(`usuario_${id_asesor}`).emit('actualizar_tabla_vales');
            }
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            return ValeController.responderErrorVale(res, error);
        }
    }
    static async rechazaVale(req, res) {
        try {
            const { id, comentarios, id_asesor } = req.body;
            if (!id) {
                return res.status(400).json({ error: 'El ID del vale es obligatorio' });
            }
            const result = await Vales_1.ValeService.rechazarVale(id, comentarios);
            if (id_asesor) {
                server_1.io.to(`usuario_${id_asesor}`).emit('nueva_notificacion', {
                    titulo: 'Vale Rechazado',
                    mensaje: `Tu vale VS-${id} ha sido rechazado.`
                });
                server_1.io.to(`usuario_${id_asesor}`).emit('actualizar_tabla_vales');
            }
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async consultarVal(req, res) {
        try {
            const id_asesor = req.query.id_asesor ? parseInt(req.query.id_asesor) : null;
            const busqueda = req.query.busqueda || null;
            const estatus = req.query.estatus ? parseInt(req.query.estatus) : null;
            const fechaInicio = req.query.fechaInicio || null;
            const fechaFin = req.query.fechaFin || null;
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Vales_1.ValeService.consultarVale(id_asesor, busqueda, estatus, fechaInicio, fechaFin, pagina, limite);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async pedidosDisponiblesVale(req, res) {
        try {
            const id_asesor = parseInt(req.query.id_asesor);
            const rol = req.query.rol ? String(req.query.rol).toLowerCase().trim() : '';
            if (isNaN(id_asesor)) {
                return res.status(400).json({ error: 'Se requiere un id_asesor válido.' });
            }
            const pedidos = await Vales_1.ValeService.pedidosDisponiblesVale(id_asesor, rol);
            return res.status(200).json(pedidos);
        }
        catch (error) {
            console.error('Error al listar pedidos disponibles para vale:', error);
            return res.status(500).json({ error: 'Error interno del servidor.' });
        }
    }
    static async getValePorId(req, res) {
        try {
            const id = parseInt(req.params.id);
            if (isNaN(id)) {
                return res.status(400).json({ error: 'ID de vale inválido' });
            }
            const productos = await Vales_1.ValeService.obtenerDetallesVale(id);
            res.status(200).json({ productos });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async solicitarValeDemo(req, res) {
        try {
            const { id_asesor, id_cliente, empresa_no_registrada, id_visita, productos } = req.body;
            if (!id_asesor || !id_visita || !productos) {
                return res.status(400).json({ error: 'El asesor, la visita y los equipos son obligatorios' });
            }
            const result = await Vales_1.ValeService.solicitarValeDemo(id_asesor, id_cliente, empresa_no_registrada, id_visita, productos);
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('nueva_notificacion', {
                titulo: 'Nueva Solicitud Demo',
                mensaje: 'Se ha generado una nueva solicitud de vale para demostración.'
            });
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            return res.status(200).json(result);
        }
        catch (error) {
            console.error('Error al solicitar vale demo:', error);
            return res.status(500).json({ error: 'Error interno del servidor al crear el vale de demostración' });
        }
    }
    static async aceptaValeDemo(req, res) {
        try {
            const { id, comentarios, id_asesor, detalles } = req.body;
            if (!id) {
                return res.status(400).json({ error: 'El ID del vale es obligatorio' });
            }
            const result = await Vales_1.ValeService.aceptarValeDemo(id, comentarios, detalles);
            const mensaje = (result[0] && result[0][0]) ? result[0][0].mensaje : (result.mensaje || '');
            if (typeof mensaje === 'string' && mensaje.startsWith('Error')) {
                return res.status(400).json({ error: mensaje });
            }
            if (id_asesor) {
                server_1.io.to(`usuario_${id_asesor}`).emit('nueva_notificacion', {
                    titulo: 'Vale Demo Autorizado',
                    mensaje: `Tu vale para demostración VS-${id} ha sido autorizado y los equipos apartados.`
                });
                server_1.io.to(`usuario_${id_asesor}`).emit('actualizar_tabla_vales');
            }
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            res.status(200).json({ mensaje: mensaje, data: result });
        }
        catch (error) {
            console.error('Error al aceptar vale demo:', error);
            res.status(500).json({ error: 'Error interno del servidor al autorizar el vale demo' });
        }
    }
    static async visitasDisponiblesVale(req, res) {
        try {
            const { id_tecnico } = req.params;
            if (!id_tecnico) {
                return res.status(400).json({ error: 'El ID del técnico es obligatorio' });
            }
            const result = await Vales_1.ValeService.visitasDisponiblesVale(Number(id_tecnico));
            return res.status(200).json(result);
        }
        catch (error) {
            console.error('Error al obtener visitas disponibles para vale demo:', error);
            return res.status(500).json({ error: 'Error interno del servidor al cargar las visitas' });
        }
    }
    static async listarFoliosAsesores(req, res) {
        try {
            const asesores = await Vales_1.ValeService.listarFoliosAsesores();
            res.status(200).json({ asesores });
        }
        catch (error) {
            console.error('Error al listar folios de asesores:', error);
            res.status(500).json({ error: 'Error interno del servidor.' });
        }
    }
    static async obtenerFolioAsesor(req, res) {
        try {
            const idAsesor = parseInt(req.params.idAsesor);
            if (isNaN(idAsesor)) {
                return res.status(400).json({ error: 'id de asesor inválido.' });
            }
            const folio = await Vales_1.ValeService.obtenerFolioAsesor(idAsesor);
            if (!folio) {
                return res.status(404).json({ error: 'Asesor no encontrado.' });
            }
            res.status(200).json(folio);
        }
        catch (error) {
            console.error('Error al obtener el folio del asesor:', error);
            res.status(500).json({ error: 'Error interno del servidor.' });
        }
    }
    static async actualizarFolioAsesor(req, res) {
        try {
            const idAsesor = parseInt(req.params.idAsesor);
            const { iniciales, consecutivo } = req.body;
            if (isNaN(idAsesor)) {
                return res.status(400).json({ error: 'id de asesor inválido.' });
            }
            if (!iniciales || typeof iniciales !== 'string' || !/^[A-Za-z]{1,5}$/.test(iniciales.trim())) {
                return res.status(400).json({ error: 'Las iniciales deben tener de 1 a 5 letras.' });
            }
            const consecutivoNum = parseInt(consecutivo);
            if (isNaN(consecutivoNum) || consecutivoNum < 1) {
                return res.status(400).json({ error: 'Un consecutivo válido mayor a 0 es requerido.' });
            }
            const actualizado = await Vales_1.ValeService.actualizarFolioAsesor(idAsesor, iniciales, consecutivoNum);
            if (actualizado) {
                return res.status(200).json({ mensaje: 'Folio del asesor actualizado correctamente.' });
            }
            else {
                return res.status(404).json({ error: 'No se encontró al asesor.' });
            }
        }
        catch (error) {
            console.error('Error al actualizar el folio del asesor:', error);
            const status = error.status || 500;
            return res.status(status).json({ error: error.message || 'Error interno del servidor.' });
        }
    }
    static async verificarFolioVale(req, res) {
        try {
            const folio = (req.query.folio || '').trim();
            if (!folio) {
                return res.status(400).json({ error: 'Parámetro folio requerido.' });
            }
            const resultado = await Vales_1.ValeService.verificarFolioValeExistente(folio);
            res.status(200).json(resultado);
        }
        catch (error) {
            console.error('Error al verificar folio de vale:', error);
            res.status(500).json({ error: error.message || 'Error interno del servidor' });
        }
    }
    static async descargarPDF(req, res) {
        try {
            const idVale = Number(req.params.id);
            if (!Number.isInteger(idVale) || idVale <= 0) {
                res.status(400).json({
                    error: 'El ID del vale no es válido'
                });
                return;
            }
            const pdfBuffer = await Vales_1.ValeService.generarPDFvale(idVale);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="Vale_${idVale}.pdf"`);
            res.setHeader('Content-Length', pdfBuffer.length);
            res.end(pdfBuffer);
        }
        catch (error) {
            console.error('Error generando PDF:', error);
            res.status(500).json({
                error: 'Error al generar el documento PDF'
            });
        }
    }
    static async asignarFolio(req, res) {
        try {
            const { id_vale, folio } = req.body;
            if (!id_vale || !folio) {
                return res.status(400).json({ error: 'El ID del vale y el folio son obligatorios' });
            }
            const result = await Vales_1.ValeService.asignarFolioManual(id_vale, folio);
            if (result.resultado === 'ERROR') {
                return res.status(409).json({ error: result.mensaje });
            }
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            return res.status(200).json({ message: result.mensaje });
        }
        catch (error) {
            console.error('Error en asignarFolio:', error);
            return res.status(500).json({ error: 'Error interno del servidor al asignar el folio manual' });
        }
    }
    static async asignarFolioCotizacion(req, res) {
        try {
            const { id_vale, folio } = req.body;
            if (!id_vale || !folio) {
                return res.status(400).json({ error: 'El ID del vale y el folio son obligatorios' });
            }
            const result = await Vales_1.ValeService.asignarFolioCotizacionManual(id_vale, folio);
            if (result.resultado === 'ERROR') {
                return res.status(409).json({ error: result.mensaje });
            }
            server_1.io.to('rol_Almacen').to('rol_Administrador').emit('actualizar_tabla_vales');
            return res.status(200).json({ message: result.mensaje });
        }
        catch (error) {
            console.error('Error en asignarFolioCotizacion:', error);
            return res.status(500).json({ error: 'Error interno del servidor al asignar folio de cotización' });
        }
    }
}
exports.ValeController = ValeController;
