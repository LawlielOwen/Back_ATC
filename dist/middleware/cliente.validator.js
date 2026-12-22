"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reglasValidacionCliente = void 0;
const express_validator_1 = require("express-validator");
exports.reglasValidacionCliente = [
    (0, express_validator_1.body)('Nombre')
        .trim()
        .escape()
        .notEmpty().withMessage('El nombre es obligatorio')
        .isString().withMessage('El nombre debe ser texto'),
    (0, express_validator_1.body)('RFC')
        .trim()
        .toUpperCase()
        .notEmpty().withMessage('El RFC es obligatorio')
        .isLength({ min: 12, max: 13 }).withMessage('El RFC debe tener entre 12 y 13 caracteres'),
    (0, express_validator_1.body)('correo')
        .trim()
        .isEmail().withMessage('Debe ser un correo válido')
        .normalizeEmail(),
    (0, express_validator_1.body)('id_asesor')
        .optional()
        .isInt().withMessage('El ID del asesor debe ser un número entero')
];
