"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExcelController = void 0;
const excel_1 = require("../Service/excel");
class ExcelController {
    static async reporteInventario(req, res) {
        try {
            const archivo = await excel_1.ExcelService.generarReporteInventario();
            const fecha = new Date().toISOString().substring(0, 10);
            const nombreArchivo = `Reporte_Inventario_${fecha}.xlsx`;
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`);
            res.setHeader('Content-Length', archivo.length);
            return res.status(200).send(archivo);
        }
        catch (error) {
            console.error('Error al generar reporte de inventario:', error);
            return res.status(500).json({
                error: 'No se pudo generar el reporte de inventario.'
            });
        }
    }
}
exports.ExcelController = ExcelController;
