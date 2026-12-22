import { Prisma } from '@prisma/client';
import { prisma } from '../Config/prisma';
import {
    BuscarTicketsFiltros,
    CerrarTicketInput,
    CrearTicketInput,
    ModificarTicketInput,
    Ticket,
    TICKET_ESTATUS,
    TICKET_ESTATUS_ABIERTOS,
    TICKET_ESTATUS_VALIDOS,
    TicketServiceError,
    UsuarioContextoTicket,
} from '../Model/Tickets';

const MAX_LONGITUD_PROSPECTO = 150;
const MAX_LONGITUD_TEXTO = 60000;
const MAX_LONGITUD_BUSQUEDA = 500;
const MAX_LIMITE_PAGINACION = 100;
const ZONA_HORARIA_NEGOCIO = 'America/Mexico_City';

const ticketInclude = {
    asesores: {
        select: {
            Nombre: true,
            app: true,
            apm: true,
        },
    },
    clientes: {
        select: {
            Nombre: true,
        },
    },
} satisfies Prisma.ticketsInclude;

type TicketConRelaciones = Prisma.ticketsGetPayload<{
    include: typeof ticketInclude;
}>;

function esRolAsesor(rol?: string): boolean {
    return (rol || '').trim().toLowerCase() === 'asesor';
}

function parsearEnteroPositivoObligatorio(valor: unknown, nombreCampo: string): number {
    if (valor === undefined || valor === null || valor === '') {
        throw new TicketServiceError(`El campo ${nombreCampo} es obligatorio.`, 400);
    }

    const numero = typeof valor === 'number' ? valor : Number(String(valor).trim());
    if (!Number.isInteger(numero) || numero <= 0) {
        throw new TicketServiceError(`El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
    }

    return numero;
}

function parsearEnteroPositivoOpcional(valor: unknown, nombreCampo: string): number | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor === 'string') {
        const limpio = valor.trim();
        if (limpio === '' || limpio === '0') {
            return null;
        }
        const numero = Number(limpio);
        if (!Number.isInteger(numero) || numero <= 0) {
            throw new TicketServiceError(`El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
        }
        return numero;
    }

    if (typeof valor === 'number') {
        if (valor === 0) {
            return null;
        }
        if (!Number.isInteger(valor) || valor < 0) {
            throw new TicketServiceError(`El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
        }
        return valor;
    }

    throw new TicketServiceError(`El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
}

function normalizarNombreProspecto(valor: unknown): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor !== 'string') {
        throw new TicketServiceError('El nombre del prospecto debe ser texto.', 400);
    }

    const limpio = valor.trim();
    if (limpio.length === 0) {
        return null;
    }

    if (limpio.length > MAX_LONGITUD_PROSPECTO) {
        throw new TicketServiceError(
            `El nombre del prospecto no puede exceder los ${MAX_LONGITUD_PROSPECTO} caracteres.`,
            400
        );
    }

    return limpio;
}

function normalizarUrlTicket(valor: unknown): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor !== 'string') {
        throw new TicketServiceError('La URL del ticket debe ser texto.', 400);
    }

    const limpia = valor.trim();
    if (limpia.length === 0) {
        return null;
    }

    if (Buffer.byteLength(limpia, 'utf8') > MAX_LONGITUD_TEXTO) {
        throw new TicketServiceError('La URL del ticket excede la longitud máxima permitida.', 400);
    }

    let urlParseada: URL;
    try {
        urlParseada = new URL(limpia);
    } catch {
        throw new TicketServiceError(
            'La URL del ticket no tiene un formato válido. Debe iniciar con http:// o https://.',
            400
        );
    }

    if (urlParseada.protocol !== 'http:' && urlParseada.protocol !== 'https:') {
        throw new TicketServiceError(
            'La URL del ticket debe utilizar protocolo http:// o https://.',
            400
        );
    }

    return limpia;
}

function normalizarComentarios(valor: unknown): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor !== 'string') {
        throw new TicketServiceError('Los comentarios deben ser texto.', 400);
    }

    const limpio = valor.trim();
    if (limpio.length === 0) {
        return null;
    }

    if (Buffer.byteLength(limpio, 'utf8') > MAX_LONGITUD_TEXTO) {
        throw new TicketServiceError('Los comentarios exceden la longitud máxima permitida.', 400);
    }

    return limpio;
}

function normalizarBanderaBinaria(valor: unknown, nombreCampo: string): 0 | 1 {
    if (valor === true || valor === 1 || valor === '1' || valor === 'true') {
        return 1;
    }
    if (valor === false || valor === 0 || valor === '0' || valor === 'false') {
        return 0;
    }
    throw new TicketServiceError(
        `El campo ${nombreCampo} debe ser un valor booleano o numérico válido (0 o 1).`,
        400
    );
}

function validarRelacionClienteProspecto(idCliente: number | null, nombreProspecto: string | null) {
    if (idCliente === null && nombreProspecto === null) {
        throw new TicketServiceError(
            'Debe seleccionar un cliente registrado o ingresar el nombre de un prospecto.',
            400
        );
    }

    if (idCliente !== null && nombreProspecto !== null) {
        throw new TicketServiceError(
            'No se puede asignar simultáneamente un cliente registrado y un prospecto; envíe solo uno.',
            400
        );
    }
}

function construirNombreCompletoAsesor(
    asesor: { Nombre: string | null; app: string | null; apm: string | null } | null | undefined
): string {
    if (!asesor) {
        return '';
    }

    return [asesor.Nombre, asesor.app, asesor.apm]
        .map((parte) => parte?.trim())
        .filter((parte): parte is string => Boolean(parte))
        .join(' ');
}

function mapearTicketRespuesta(registro: TicketConRelaciones): Ticket {
    const nombreClienteOficial = registro.clientes?.Nombre ?? null;
    const nombreProspecto = registro.nombre_prospecto ?? null;

    return {
        id_ticket: registro.id,
        url_ticket: registro.url_ticket ?? null,
        id_asesor: registro.id_asesor,
        nombre_asesor: construirNombreCompletoAsesor(registro.asesores),
        id_cliente: registro.id_cliente ?? null,
        nombre_cliente_oficial: nombreClienteOficial,
        nombre_prospecto: nombreProspecto,
        cliente_final: nombreClienteOficial ?? nombreProspecto ?? '',
        estatus: registro.estatus ?? TICKET_ESTATUS.ASIGNADO,
        venta_exitosa: registro.venta_exitosa ?? null,
        cliente_registrado: registro.cliente_registrado ?? 0,
        comentarios: registro.comentarios ?? null,
        fecha_alta: registro.fecha_alta ?? '',
        fecha_cierre: registro.fecha_cierre ?? null,
    };
}

function obtenerAnioActualNegocio(): number {
    const anioTexto = new Intl.DateTimeFormat('en-US', {
        timeZone: ZONA_HORARIA_NEGOCIO,
        year: 'numeric',
    }).format(new Date());

    return Number(anioTexto);
}

async function verificarAsesorExistente(tx: Prisma.TransactionClient, idAsesor: number) {
    const asesor = await tx.asesores.findUnique({
        where: { id: idAsesor },
        select: { id: true, Estatus: true },
    });

    if (!asesor) {
        throw new TicketServiceError('El asesor especificado no existe.', 404);
    }

    if (asesor.Estatus === 0) {
        throw new TicketServiceError('El asesor especificado está inactivo.', 400);
    }
}

async function verificarClienteExistente(tx: Prisma.TransactionClient, idCliente: number) {
    const cliente = await tx.clientes.findUnique({
        where: { id: idCliente },
        select: { id: true },
    });

    if (!cliente) {
        throw new TicketServiceError('El cliente especificado no existe.', 404);
    }
}

export class TicketService {
    static async crearTicket(datos: CrearTicketInput, usuario?: UsuarioContextoTicket) {
        const esAsesor = esRolAsesor(usuario?.Rol);
        const idAsesorEntrada =
            esAsesor && (datos.id_asesor === undefined || datos.id_asesor === null || datos.id_asesor === '')
                ? usuario?.id
                : datos.id_asesor;

        const idAsesor = parsearEnteroPositivoObligatorio(idAsesorEntrada, 'id_asesor');

        if (esAsesor && usuario && idAsesor !== usuario.id) {
            throw new TicketServiceError(
                'Un asesor solo puede crear tickets asignados a su propio usuario.',
                403
            );
        }

        const idCliente = parsearEnteroPositivoOpcional(datos.id_cliente, 'id_cliente');
        const nombreProspecto = normalizarNombreProspecto(datos.nombre_prospecto);
        validarRelacionClienteProspecto(idCliente, nombreProspecto);

        const urlTicket = normalizarUrlTicket(datos.url_ticket);
        const comentarios = normalizarComentarios(datos.comentarios);

        const ticketCreado = await prisma.$transaction(async (tx) => {
            await verificarAsesorExistente(tx, idAsesor);

            if (idCliente !== null) {
                await verificarClienteExistente(tx, idCliente);
            }

            return tx.tickets.create({
                data: {
                    id_asesor: idAsesor,
                    id_cliente: idCliente,
                    nombre_prospecto: nombreProspecto,
                    url_ticket: urlTicket,
                    estatus: TICKET_ESTATUS.ASIGNADO,
                    cliente_registrado: idCliente !== null ? 1 : 0,
                    comentarios,
                },
                select: {
                    id: true,
                },
            });
        });

        return {
            id_ticket: ticketCreado.id,
            mensaje: 'Ticket asignado y creado correctamente.',
        };
    }

    static async modificarTicket(id_ticket: number, datos: ModificarTicketInput) {
        const idAsesor = parsearEnteroPositivoObligatorio(datos.id_asesor, 'id_asesor');
        const idCliente = parsearEnteroPositivoOpcional(datos.id_cliente, 'id_cliente');
        const nombreProspecto = normalizarNombreProspecto(datos.nombre_prospecto);
        validarRelacionClienteProspecto(idCliente, nombreProspecto);

        const urlTicket = normalizarUrlTicket(datos.url_ticket);
        const comentarios = normalizarComentarios(datos.comentarios);

        await prisma.$transaction(async (tx) => {
            const ticketActual = await tx.tickets.findUnique({
                where: { id: id_ticket },
                select: { id: true, estatus: true },
            });

            if (!ticketActual) {
                throw new TicketServiceError('El ticket especificado no existe.', 404);
            }

            if (ticketActual.estatus === TICKET_ESTATUS.CERRADO) {
                throw new TicketServiceError('No se puede modificar un ticket que ya está cerrado.', 409);
            }

            await verificarAsesorExistente(tx, idAsesor);

            if (idCliente !== null) {
                await verificarClienteExistente(tx, idCliente);
            }

            await tx.tickets.update({
                where: { id: id_ticket },
                data: {
                    id_asesor: idAsesor,
                    id_cliente: idCliente,
                    nombre_prospecto: nombreProspecto,
                    cliente_registrado: idCliente !== null ? 1 : 0,
                    url_ticket: urlTicket,
                    comentarios,
                },
            });
        });

        return {
            mensaje: 'Información del ticket actualizada correctamente.',
        };
    }

    static async cambiarEstatus(
        id_ticket: number,
        nuevo_estatus: unknown,
        usuario?: UsuarioContextoTicket
    ) {
        const estatusNumerico = parsearEnteroPositivoObligatorio(nuevo_estatus, 'nuevo_estatus');

        if (estatusNumerico === TICKET_ESTATUS.CERRADO) {
            throw new TicketServiceError(
                'Para cerrar un ticket utiliza el flujo de cierre (/api/tickets/:id/cerrar).',
                400
            );
        }

        if (!TICKET_ESTATUS_ABIERTOS.includes(estatusNumerico)) {
            throw new TicketServiceError(
                'Estatus inválido. Valores permitidos: 1 (Asignado), 2 (Contactado) o 3 (Cotizado).',
                400
            );
        }

        await prisma.$transaction(async (tx) => {
            const ticketActual = await tx.tickets.findUnique({
                where: { id: id_ticket },
                select: { id: true, id_asesor: true, estatus: true },
            });

            if (!ticketActual) {
                throw new TicketServiceError('El ticket no existe.', 404);
            }

            if (esRolAsesor(usuario?.Rol) && usuario && ticketActual.id_asesor !== usuario.id) {
                throw new TicketServiceError(
                    'No tienes permisos para actualizar el estatus de un ticket asignado a otro asesor.',
                    403
                );
            }

            if (ticketActual.estatus === TICKET_ESTATUS.CERRADO) {
                throw new TicketServiceError(
                    'No se puede cambiar el estatus de un ticket que ya está cerrado.',
                    409
                );
            }

            await tx.tickets.update({
                where: { id: id_ticket },
                data: { estatus: estatusNumerico },
            });
        });

        return {
            mensaje: 'Estatus del ticket actualizado correctamente.',
        };
    }

    static async cerrarTicket(
        id_ticket: number,
        datosCierre: CerrarTicketInput,
        usuario?: UsuarioContextoTicket
    ) {
        const ventaExitosa = normalizarBanderaBinaria(datosCierre.venta_exitosa, 'venta_exitosa');
        const clienteRegistrado = normalizarBanderaBinaria(
            datosCierre.cliente_registrado,
            'cliente_registrado'
        );
        const nuevoIdCliente = parsearEnteroPositivoOpcional(
            datosCierre.nuevo_id_cliente,
            'nuevo_id_cliente'
        );

        await prisma.$transaction(async (tx) => {
            const ticketActual = await tx.tickets.findUnique({
                where: { id: id_ticket },
                select: { id: true, id_asesor: true, id_cliente: true, estatus: true },
            });

            if (!ticketActual) {
                throw new TicketServiceError('El ticket no existe.', 404);
            }

            if (esRolAsesor(usuario?.Rol) && usuario && ticketActual.id_asesor !== usuario.id) {
                throw new TicketServiceError(
                    'No tienes permisos para cerrar un ticket asignado a otro asesor.',
                    403
                );
            }

            if (ticketActual.estatus === TICKET_ESTATUS.CERRADO) {
                throw new TicketServiceError('El ticket ya se encuentra cerrado.', 409);
            }

            if (nuevoIdCliente !== null) {
                await verificarClienteExistente(tx, nuevoIdCliente);
            }

            const idClienteFinal = nuevoIdCliente ?? ticketActual.id_cliente;

            await tx.tickets.update({
                where: { id: id_ticket },
                data: {
                    estatus: TICKET_ESTATUS.CERRADO,
                    venta_exitosa: ventaExitosa,
                    cliente_registrado: nuevoIdCliente !== null ? 1 : clienteRegistrado,
                    id_cliente: idClienteFinal,
                    fecha_cierre: new Date(),
                },
            });
        });

        return {
            mensaje: 'Ticket cerrado exitosamente y métricas registradas.',
        };
    }

    static async buscarTickets(
        filtros: BuscarTicketsFiltros,
        usuario?: UsuarioContextoTicket
    ): Promise<{ tickets: Ticket[]; total: number }> {
        const textoBusqueda = (filtros.busqueda || '').trim();
        if (textoBusqueda.length > MAX_LONGITUD_BUSQUEDA) {
            throw new TicketServiceError(
                `El texto de búsqueda no puede exceder los ${MAX_LONGITUD_BUSQUEDA} caracteres.`,
                400
            );
        }

        const estatusFiltro = filtros.estatus ?? 0;
        if (estatusFiltro !== 0 && !TICKET_ESTATUS_VALIDOS.includes(estatusFiltro)) {
            throw new TicketServiceError(
                'Filtro de estatus inválido. Valores permitidos: 1 (Asignado), 2 (Contactado), 3 (Cotizado) o 4 (Cerrado).',
                400
            );
        }

        const esAsesor = esRolAsesor(usuario?.Rol);
        const idAsesorEfectivo = esAsesor && usuario ? usuario.id : filtros.idAsesor ?? 0;

        const pagina = filtros.pagina >= 1 ? filtros.pagina : 1;
        const limite = Math.min(Math.max(filtros.limite, 1), MAX_LIMITE_PAGINACION);
        const skip = (pagina - 1) * limite;

        const condicionesAnd: Prisma.ticketsWhereInput[] = [];

        if (estatusFiltro > 0) {
            condicionesAnd.push({ estatus: estatusFiltro });
        }

        if (idAsesorEfectivo > 0) {
            condicionesAnd.push({ id_asesor: idAsesorEfectivo });
        }

        if (textoBusqueda.length > 0) {
            const palabras = textoBusqueda.split(/\s+/).filter(Boolean);
            const condicionesBusqueda: Prisma.ticketsWhereInput[] = [
                {
                    asesores: {
                        AND: palabras.map((palabra) => ({
                            OR: [
                                { Nombre: { contains: palabra } },
                                { app: { contains: palabra } },
                                { apm: { contains: palabra } },
                            ],
                        })),
                    },
                },
                {
                    clientes: {
                        is: {
                            Nombre: { contains: textoBusqueda },
                        },
                    },
                },
                { nombre_prospecto: { contains: textoBusqueda } },
                { url_ticket: { contains: textoBusqueda } },
                { comentarios: { contains: textoBusqueda } },
            ];

            if (/^\d+$/.test(textoBusqueda)) {
                const idBuscado = Number(textoBusqueda);
                if (Number.isSafeInteger(idBuscado) && idBuscado > 0 && idBuscado <= 2147483647) {
                    condicionesBusqueda.push({ id: idBuscado });
                }
            }

            condicionesAnd.push({ OR: condicionesBusqueda });
        }

        const where: Prisma.ticketsWhereInput =
            condicionesAnd.length > 0 ? { AND: condicionesAnd } : {};

        const [registros, total] = await prisma.$transaction([
            prisma.tickets.findMany({
                where,
                include: ticketInclude,
                orderBy: [{ fecha_alta: 'desc' }, { id: 'desc' }],
                take: limite,
                skip,
            }),
            prisma.tickets.count({ where }),
        ]);

        return {
            tickets: registros.map(mapearTicketRespuesta),
            total,
        };
    }

    static async contarTicketsAnual(
        usuario?: UsuarioContextoTicket,
        idAsesorFiltro?: number
    ): Promise<{ total: number }> {
        const anioActual = obtenerAnioActualNegocio();
        const inicioAnio = new Date(Date.UTC(anioActual, 0, 1, 0, 0, 0));
        const inicioSiguienteAnio = new Date(Date.UTC(anioActual + 1, 0, 1, 0, 0, 0));

        const esAsesor = esRolAsesor(usuario?.Rol);
        const idAsesorEfectivo = esAsesor && usuario ? usuario.id : idAsesorFiltro ?? 0;

        const where: Prisma.ticketsWhereInput = {
            fecha_alta: {
                gte: inicioAnio,
                lt: inicioSiguienteAnio,
            },
            ...(idAsesorEfectivo > 0 ? { id_asesor: idAsesorEfectivo } : {}),
        };

        const total = await prisma.tickets.count({ where });

        return { total };
    }
}
