"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MovimientoController = void 0;
const Movimientos_1 = require("../Service/Movimientos");
class MovimientoController {
    static async getMovimientos(req, res) {
        try {
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Movimientos_1.MovimientoService.obtenerMov(pagina, limite);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async registrarSalida(req, res) {
        try {
            const { codigo, cantidad, destino, id_asesor, id_cliente, clienteNoRegistrado, motivoSalida, requestId } = req.body;
            if (!codigo || !cantidad || cantidad <= 0 || !destino) {
                return res.status(400).json({
                    error: 'Código, cantidad (mayor a 0) y destino son obligatorios'
                });
            }
            if (!requestId || typeof requestId !== 'string' || requestId.trim().length !== 36) {
                return res.status(400).json({
                    error: 'El identificador único de la operación no es válido'
                });
            }
            if (!id_asesor || isNaN(Number(id_asesor))) {
                return res.status(400).json({
                    error: 'El responsable de la salida es obligatorio'
                });
            }
            let destinoNormalizado;
            switch (destino.toLowerCase().trim()) {
                case 'pedido':
                    destinoNormalizado = 'Pedido';
                    break;
                case 'entrega mostrador':
                    destinoNormalizado = 'Entrega Mostrador';
                    break;
                case 'salida administrativa':
                    destinoNormalizado = 'Salida Administrativa';
                    break;
                case 'almacen':
                    destinoNormalizado = 'Almacen';
                    break;
                default:
                    return res.status(400).json({
                        error: 'El destino especificado no es válido'
                    });
            }
            if (destinoNormalizado === 'Salida Administrativa' &&
                (!motivoSalida || motivoSalida.trim() === '')) {
                return res.status(400).json({
                    error: 'El motivo de la salida administrativa es obligatorio'
                });
            }
            const idAsesorParseado = id_asesor
                ? parseInt(id_asesor)
                : null;
            const idClienteParseado = id_cliente
                ? parseInt(id_cliente)
                : null;
            const empresaNoRegistrada = clienteNoRegistrado || null;
            const motivoSalidaFinal = destinoNormalizado === 'Salida Administrativa'
                ? motivoSalida.trim()
                : null;
            const result = await Movimientos_1.MovimientoService.registrarSalidaProducto(codigo, parseInt(cantidad), destinoNormalizado, idAsesorParseado, idClienteParseado, empresaNoRegistrada, motivoSalidaFinal, requestId.trim());
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({
                error: 'Error interno del servidor'
            });
        }
    }
    static async getMensuales(req, res) {
        try {
            const result = await Movimientos_1.MovimientoService.estadisticaMensual();
            if (result) {
                res.status(200).json(result);
            }
            else {
                res.status(404).json({ error: 'Movimientos no encontrados' });
            }
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async consultarMov(req, res) {
        try {
            const busqueda = req.query.busqueda || null;
            const tipo = req.query.tipo || null;
            const destino = req.query.destino || null;
            const fechaInicio = req.query.fechaInicio || null;
            const fechaFin = req.query.fechaFin || null;
            const pagina = parseInt(req.query.pagina) || 1;
            const limite = parseInt(req.query.limite) || 10;
            const result = await Movimientos_1.MovimientoService.consultarMov(busqueda, tipo, destino, fechaInicio, fechaFin, pagina, limite);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
    static async getMovPorId(req, res) {
        try {
            const id = parseInt(req.params.id);
            const result = await Movimientos_1.MovimientoService.obtenerMovPorId(id);
            if (result) {
                res.status(200).json(result);
            }
            else {
                res.status(404).json({ error: 'Movimiento no encontrado' });
            }
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
}
exports.MovimientoController = MovimientoController;
