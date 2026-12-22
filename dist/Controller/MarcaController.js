"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarcaController = void 0;
const Marcas_1 = require("../Service/Marcas");
class MarcaController {
    static async getMarcasActivas(req, res) {
        try {
            const busqueda = req.query.busqueda || null;
            const result = await Marcas_1.MarcaService.obtenerMarcasActivas(busqueda);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async getMarcasConConteos(req, res) {
        try {
            const busqueda = req.query.busqueda || null;
            const estatus = req.query.estatus !== undefined ? Number(req.query.estatus) : null;
            const limite = req.query.limite ? Number(req.query.limite) : 10;
            const pagina = req.query.pagina ? Number(req.query.pagina) : 1;
            const offset = (pagina - 1) * limite;
            const result = await Marcas_1.MarcaService.obtenerMarcasConConteos(busqueda, estatus, limite, offset);
            res.status(200).json(result);
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async agregarMarca(req, res) {
        try {
            const { Nombre } = req.body;
            if (!Nombre || Nombre.trim() === '') {
                return res.status(400).json({ error: 'El nombre de la marca es obligatorio' });
            }
            const mensaje = await Marcas_1.MarcaService.agregarMarca(Nombre.trim());
            res.status(201).json({ mensaje });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async modificarMarca(req, res) {
        try {
            const { id } = req.params;
            const { Nombre } = req.body;
            if (!Nombre || Nombre.trim() === '') {
                return res.status(400).json({ error: 'El nombre de la marca es obligatorio' });
            }
            const mensaje = await Marcas_1.MarcaService.modificarMarca(Number(id), Nombre.trim());
            res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async eliminarMarca(req, res) {
        try {
            const { id } = req.params;
            const mensaje = await Marcas_1.MarcaService.eliminarMarca(Number(id));
            res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
    static async activarMarca(req, res) {
        try {
            const { id } = req.params;
            const mensaje = await Marcas_1.MarcaService.activarMarca(Number(id));
            res.status(200).json({ mensaje });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Error interno en el servidor' });
        }
    }
}
exports.MarcaController = MarcaController;
