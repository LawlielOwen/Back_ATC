"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricaController = void 0;
const metricas_1 = require("../Service/metricas");
class MetricaController {
    static obtenerIdFiltro(req) {
        const usuario = req.usuario;
        if (usuario && usuario.Rol === 'Asesor') {
            return usuario.id;
        }
        return null;
    }
    // 1. Productos más vendidos (Top 5)
    static async getProductosTop(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const meses = req.query.meses ? Number(req.query.meses) : 3;
            const data = await metricas_1.MetricaService.obtenerProductosTop(idAsesorFiltro, meses);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error en getProductosTop:', error);
            res.status(500).json({ error: 'Error al obtener los productos más vendidos' });
        }
    }
    // 2. Productos menos vendidos (Bottom 5)
    static async getProductosMenosVendidos(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const meses = req.query.meses ? Number(req.query.meses) : 3;
            const data = await metricas_1.MetricaService.obtenerProductosMenosVendidos(idAsesorFiltro, meses);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error en getProductosMenosVendidos:', error);
            res.status(500).json({ error: 'Error al obtener los productos menos vendidos' });
        }
    }
    // 3. Tasa de conversión (Cotizado vs Vendido)
    static async getConversion(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const moneda = req.query.moneda || 'GLOBAL';
            const idCliente = req.query.id_cliente ? Number(req.query.id_cliente) : null;
            const data = await metricas_1.MetricaService.getTasaConversion(moneda, idCliente, idAsesorFiltro);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error:', error);
            res.status(500).json({ error: 'Error al obtener la conversión' });
        }
    }
    // 4. Productos Estrella
    static async getProductosEstrella(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const idCliente = req.query.id_cliente ? Number(req.query.id_cliente) : null;
            const data = await metricas_1.MetricaService.obtenerProductosEstrella(idCliente, idAsesorFiltro);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error en getProductosEstrella:', error);
            res.status(500).json({ error: 'Error al obtener los productos estrella' });
        }
    }
    // 5. Tendencia de Cotizaciones
    static async getTendenciaCotizaciones(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const moneda = req.query.moneda || 'GLOBAL';
            const fechaInicio = req.query.fecha_inicio || null;
            const fechaFin = req.query.fecha_fin || null;
            const data = await metricas_1.MetricaService.obtenerTendenciaCotizaciones(moneda, fechaInicio, fechaFin, idAsesorFiltro);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error en getTendenciaCotizaciones:', error);
            res.status(500).json({ error: 'Error al obtener la tendencia de cotizaciones' });
        }
    }
    // 6. Estadísticas Generales del Mes (KPIs Globales)
    static async getEstadisticasGenerales(req, res) {
        try {
            const idAsesorFiltro = MetricaController.obtenerIdFiltro(req);
            const data = await metricas_1.MetricaService.obtenerEstadisticasGenerales(idAsesorFiltro);
            res.status(200).json(data);
        }
        catch (error) {
            console.error('Error en getEstadisticasGenerales:', error);
            res.status(500).json({ error: 'Error al obtener las estadísticas generales del mes' });
        }
    }
}
exports.MetricaController = MetricaController;
