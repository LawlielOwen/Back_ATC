"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TicketController = void 0;
const client_1 = require("@prisma/client");
const Tickets_1 = require("../Model/Tickets");
const ticket_1 = require("../Service/ticket");
function obtenerUsuarioAutenticado(req) {
    if (!req.usuario || !Number.isInteger(req.usuario.id) || req.usuario.id <= 0) {
        return null;
    }
    return {
        id: req.usuario.id,
        Rol: req.usuario.Rol,
    };
}
function parsearIdTicketParam(valor) {
    if (typeof valor !== 'string') {
        return null;
    }
    const limpio = valor.trim();
    if (!/^\d+$/.test(limpio)) {
        return null;
    }
    const numero = Number(limpio);
    if (!Number.isSafeInteger(numero) || numero <= 0) {
        return null;
    }
    return numero;
}
function parsearEnteroQuery(valor, nombreCampo, valorPorDefecto, permitirCero) {
    if (valor === undefined || valor === null) {
        return valorPorDefecto;
    }
    const texto = String(valor).trim();
    if (texto === '' || texto === 'null' || texto === 'undefined') {
        return valorPorDefecto;
    }
    if (!/^\d+$/.test(texto)) {
        throw new Tickets_1.TicketServiceError(`El parámetro ${nombreCampo} debe ser un número entero válido.`, 400);
    }
    const numero = Number(texto);
    const minimo = permitirCero ? 0 : 1;
    if (!Number.isSafeInteger(numero) || numero < minimo) {
        throw new Tickets_1.TicketServiceError(`El parámetro ${nombreCampo} debe ser mayor o igual a ${minimo}.`, 400);
    }
    return numero;
}
function manejarErrorTicket(res, error, contextoLog, mensajeErrorInterno) {
    if (error instanceof Tickets_1.TicketServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'El ticket especificado no existe.' });
        }
        if (error.code === 'P2003') {
            return res.status(400).json({ error: 'Referencia inválida: el asesor o cliente indicado no existe.' });
        }
        if (error.code === 'P2000') {
            return res.status(400).json({ error: 'Uno de los campos excede la longitud máxima permitida.' });
        }
    }
    console.error(`${contextoLog}:`, error);
    return res.status(500).json({ error: mensajeErrorInterno });
}
class TicketController {
    static async crearTicket(req, res) {
        try {
            const usuario = obtenerUsuarioAutenticado(req);
            if (!usuario) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const resultado = await ticket_1.TicketService.crearTicket(req.body ?? {}, usuario);
            return res.status(201).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al crear ticket', 'Error interno del servidor al crear el ticket.');
        }
    }
    static async modificarTicket(req, res) {
        try {
            const idTicket = parsearIdTicketParam(req.params.id);
            if (idTicket === null) {
                return res.status(400).json({ error: 'ID de ticket inválido.' });
            }
            const resultado = await ticket_1.TicketService.modificarTicket(idTicket, req.body ?? {});
            return res.status(200).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al modificar ticket', 'Error interno al modificar el ticket.');
        }
    }
    static async cambiarEstatus(req, res) {
        try {
            const usuario = obtenerUsuarioAutenticado(req);
            if (!usuario) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const idTicket = parsearIdTicketParam(req.params.id);
            if (idTicket === null) {
                return res.status(400).json({ error: 'ID de ticket inválido.' });
            }
            const { nuevo_estatus } = req.body ?? {};
            if (nuevo_estatus === undefined || nuevo_estatus === null || nuevo_estatus === '') {
                return res.status(400).json({ error: 'ID de ticket y el nuevo estatus son obligatorios.' });
            }
            const resultado = await ticket_1.TicketService.cambiarEstatus(idTicket, nuevo_estatus, usuario);
            return res.status(200).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al cambiar estatus del ticket', 'Error interno al cambiar el estatus.');
        }
    }
    static async cerrarTicket(req, res) {
        try {
            const usuario = obtenerUsuarioAutenticado(req);
            if (!usuario) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const idTicket = parsearIdTicketParam(req.params.id);
            if (idTicket === null) {
                return res.status(400).json({ error: 'ID de ticket inválido.' });
            }
            const { venta_exitosa, cliente_registrado } = req.body ?? {};
            if (venta_exitosa === undefined || cliente_registrado === undefined) {
                return res
                    .status(400)
                    .json({ error: 'Faltan datos obligatorios para cerrar el ticket (Venta y Registro).' });
            }
            const resultado = await ticket_1.TicketService.cerrarTicket(idTicket, req.body ?? {}, usuario);
            return res.status(200).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al cerrar el ticket', 'Error interno al cerrar el ticket.');
        }
    }
    static async buscarTickets(req, res) {
        try {
            const usuario = obtenerUsuarioAutenticado(req);
            if (!usuario) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const { busqueda, estatus, idAsesor, pagina, limite } = req.query;
            const textoBusqueda = typeof busqueda === 'string' && busqueda !== 'null' && busqueda !== 'undefined'
                ? busqueda
                : '';
            const estatusNum = parsearEnteroQuery(estatus, 'estatus', 0, true);
            const idAsesorNum = parsearEnteroQuery(idAsesor, 'idAsesor', 0, true);
            const paginaNum = parsearEnteroQuery(pagina, 'pagina', 1, false);
            const limiteNum = parsearEnteroQuery(limite, 'limite', 10, false);
            const resultado = await ticket_1.TicketService.buscarTickets({
                busqueda: textoBusqueda,
                estatus: estatusNum,
                idAsesor: idAsesorNum,
                pagina: paginaNum,
                limite: limiteNum,
            }, usuario);
            return res.status(200).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al buscar tickets', 'Error al buscar tickets.');
        }
    }
    static async contarTicketsAnual(req, res) {
        try {
            const usuario = obtenerUsuarioAutenticado(req);
            if (!usuario) {
                return res.status(401).json({ error: 'Usuario no autenticado.' });
            }
            const idAsesorNum = parsearEnteroQuery(req.query.idAsesor, 'idAsesor', 0, true);
            const resultado = await ticket_1.TicketService.contarTicketsAnual(usuario, idAsesorNum);
            return res.status(200).json(resultado);
        }
        catch (error) {
            return manejarErrorTicket(res, error, 'Error al contar los tickets anuales', 'Error interno al obtener el conteo de tickets anuales.');
        }
    }
}
exports.TicketController = TicketController;
