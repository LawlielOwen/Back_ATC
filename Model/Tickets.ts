export const TICKET_ESTATUS = {
    ASIGNADO: 1,
    CONTACTADO: 2,
    COTIZADO: 3,
    CERRADO: 4,
} as const;

export type TicketEstatus = (typeof TICKET_ESTATUS)[keyof typeof TICKET_ESTATUS];

export const TICKET_ESTATUS_ABIERTOS: readonly number[] = [
    TICKET_ESTATUS.ASIGNADO,
    TICKET_ESTATUS.CONTACTADO,
    TICKET_ESTATUS.COTIZADO,
];

export const TICKET_ESTATUS_VALIDOS: readonly number[] = [
    TICKET_ESTATUS.ASIGNADO,
    TICKET_ESTATUS.CONTACTADO,
    TICKET_ESTATUS.COTIZADO,
    TICKET_ESTATUS.CERRADO,
];

export interface Ticket {
    id_ticket: number;
    url_ticket: string | null;
    id_asesor: number;
    nombre_asesor?: string;
    id_cliente: number | null;
    nombre_cliente_oficial?: string | null;
    nombre_prospecto: string | null;
    cliente_final?: string;
    estatus: number;
    venta_exitosa: number | null;
    cliente_registrado: number;
    comentarios: string | null;
    fecha_alta: Date | string;
    fecha_cierre: Date | string | null;
}

export interface UsuarioContextoTicket {
    id: number;
    Rol: string;
}

export interface CrearTicketInput {
    id_asesor?: unknown;
    id_cliente?: unknown;
    nombre_prospecto?: unknown;
    url_ticket?: unknown;
    comentarios?: unknown;
}

export interface ModificarTicketInput {
    id_asesor?: unknown;
    id_cliente?: unknown;
    nombre_prospecto?: unknown;
    url_ticket?: unknown;
    comentarios?: unknown;
}

export interface CerrarTicketInput {
    venta_exitosa?: unknown;
    cliente_registrado?: unknown;
    nuevo_id_cliente?: unknown;
}

export interface BuscarTicketsFiltros {
    busqueda?: string;
    estatus?: number;
    idAsesor?: number;
    pagina: number;
    limite: number;
}

export class TicketServiceError extends Error {
    public readonly statusCode: number;

    constructor(message: string, statusCode: number = 400) {
        super(message);
        this.name = 'TicketServiceError';
        this.statusCode = statusCode;
    }
}
