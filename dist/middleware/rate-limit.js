"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchLimiter = exports.loginLimiter = exports.standardLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
// 1. Límite Global Estándar
exports.standardLimiter = (0, express_rate_limit_1.default)({
    windowMs: 10 * 60 * 1000,
    max: 2000,
    message: "Se han realizado demasiadas solicitudes, por favor intente de nuevo más tarde.",
    standardHeaders: true,
    legacyHeaders: false,
});
// 2. Límite Ultra Estricto para Autenticación 
exports.loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 200,
    message: "Demasiados intentos de inicio de sesión, cuenta bloqueada temporalmente.",
    standardHeaders: true,
    legacyHeaders: false,
});
exports.searchLimiter = (0, express_rate_limit_1.default)({
    windowMs: 1 * 60 * 1000,
    max: 400,
    message: "Velocidad de consulta excedida. Espera un momento.",
    standardHeaders: true,
    legacyHeaders: false,
});
