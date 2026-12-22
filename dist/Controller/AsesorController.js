"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AsesorController = void 0;
const asesor_1 = require("../Service/asesor");
class AsesorController {
    static async getAsesores(req, res) {
        try {
            const result = await asesor_1.AsesorService.obtenerAsesores();
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async getAsesoresROL(req, res) {
        try {
            const rol = req.query.rol;
            const asesores = await asesor_1.AsesorService.obtenerAsesoresRol(rol);
            res.json(asesores);
        }
        catch (error) {
            res.status(500).json({ message: 'Error en el servidor' });
        }
    }
    static async addAsesor(req, res) {
        try {
            const asesor = req.body;
            const result = await asesor_1.AsesorService.agregarAsesor(asesor);
            res.status(201).json(result);
        }
        catch (error) {
            console.error('Error al agregar asesor:', error.message);
            res.status(400).json({ error: error.message || 'Error al intentar registrar el asesor' });
        }
    }
    static async updateAsesor(req, res) {
        try {
            const id = parseInt(req.params.id);
            const asesor = req.body;
            if (isNaN(id)) {
                return res.status(400).json({ error: 'ID de asesor inválido' });
            }
            const result = await asesor_1.AsesorService.modificarAsesor(id, asesor);
            res.status(200).json(result);
        }
        catch (error) {
            console.error('Error al modificar asesor:', error.message);
            res.status(400).json({ error: error.message || 'Error al intentar actualizar el asesor' });
        }
    }
    static async deleteAsesor(req, res) {
        try {
            const id = parseInt(req.params.id);
            if (isNaN(id)) {
                return res.status(400).json({ error: 'ID de asesor inválido' });
            }
            const result = await asesor_1.AsesorService.eliminarAsesor(id);
            res.status(200).json(result);
        }
        catch (error) {
            console.error('Error al eliminar asesor:', error.message);
            res.status(400).json({ error: error.message || 'Error al intentar eliminar el asesor' });
        }
    }
    static async buscarAsesores(req, res) {
        try {
            const pagina = Number(req.query.pagina) || 1;
            const limite = Number(req.query.limite) || 10;
            const offset = (pagina - 1) * limite;
            const busqueda = req.query.busqueda ? String(req.query.busqueda) : '';
            const estatus = req.query.estatus !== undefined ? Number(req.query.estatus) : -1;
            const resultado = await asesor_1.AsesorService.buscarAsesores(busqueda, estatus, limite, offset);
            const totalPaginas = Math.ceil(resultado.total / limite);
            res.status(200).json({
                a: resultado.a,
                total: resultado.total,
                paginas: totalPaginas,
                paginaActual: pagina
            });
        }
        catch (error) {
            console.error('Error al buscar asesores:', error);
            res.status(500).json({ error: 'Error interno en el servidor al buscar asesores' });
        }
    }
    static async countAsesoresActivos(req, res) {
        try {
            const total = await asesor_1.AsesorService.cantidadAsesoresActivos();
            res.status(200).json({ total: total });
        }
        catch (error) {
            console.error('Error al contar asesores activos:', error);
            res.status(500).json({ error: 'Error interno en el servidor al contar asesores' });
        }
    }
    static async registroAsesor(req, res) {
        try {
            const asesor = req.body;
            const result = await asesor_1.AsesorService.registroAsesor(asesor);
            res.status(201).json(result);
        }
        catch (error) {
            console.error('Error en el registro:', error.message);
            res.status(400).json({ error: error.message || 'Error al intentar el registro' });
        }
    }
    static async obtenerConsecutivoGlobal(req, res) {
        try {
            const consecutivo = await asesor_1.AsesorService.obtenerConsecutivoGlobal();
            res.status(200).json({ consecutivo });
        }
        catch (error) {
            console.error('Error al obtener el consecutivo global:', error);
            res.status(500).json({ error: 'Error interno del servidor.' });
        }
    }
    static async actualizarConsecutivoGlobal(req, res) {
        try {
            const consecutivo = parseInt(req.body.consecutivo);
            if (isNaN(consecutivo) || consecutivo < 1) {
                return res.status(400).json({ error: 'Un consecutivo válido mayor a 0 es requerido.' });
            }
            const actualizado = await asesor_1.AsesorService.actualizarConsecutivoGlobal(consecutivo);
            if (actualizado) {
                return res.status(200).json({ mensaje: 'Folio consecutivo global actualizado correctamente.' });
            }
            else {
                return res.status(404).json({ error: 'No se encontró el contador de folios.' });
            }
        }
        catch (error) {
            console.error('Error al actualizar el consecutivo global:', error);
            return res.status(500).json({ error: 'Error interno del servidor.' });
        }
    }
    static async verificarFolioGlobal(req, res) {
        try {
            const numero = parseInt(req.query.numero);
            if (isNaN(numero) || numero < 1) {
                return res.status(400).json({ error: 'Parámetros inválidos.' });
            }
            const resultado = await asesor_1.AsesorService.verificarFolioGlobalExistente(numero);
            res.status(200).json(resultado);
        }
        catch (error) {
            console.error('Error al verificar folio:', error);
            res.status(500).json({ error: error.message || 'Error interno del servidor' });
        }
    }
}
exports.AsesorController = AsesorController;
