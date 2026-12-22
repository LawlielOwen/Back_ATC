"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TicketServiceError = exports.TICKET_ESTATUS_VALIDOS = exports.TICKET_ESTATUS_ABIERTOS = exports.TICKET_ESTATUS = void 0;
exports.TICKET_ESTATUS = {
    ASIGNADO: 1,
    CONTACTADO: 2,
    COTIZADO: 3,
    CERRADO: 4,
};
exports.TICKET_ESTATUS_ABIERTOS = [
    exports.TICKET_ESTATUS.ASIGNADO,
    exports.TICKET_ESTATUS.CONTACTADO,
    exports.TICKET_ESTATUS.COTIZADO,
];
exports.TICKET_ESTATUS_VALIDOS = [
    exports.TICKET_ESTATUS.ASIGNADO,
    exports.TICKET_ESTATUS.CONTACTADO,
    exports.TICKET_ESTATUS.COTIZADO,
    exports.TICKET_ESTATUS.CERRADO,
];
class TicketServiceError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = 'TicketServiceError';
        this.statusCode = statusCode;
    }
}
exports.TicketServiceError = TicketServiceError;
