"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validarCampos = void 0;
const express_validator_1 = require("express-validator");
const validarCampos = (req, res, next) => {
    const errores = (0, express_validator_1.validationResult)(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({
            error: "Los datos enviados no tienen el formato correcto",
            detalles: errores.array()
        });
    }
    next();
};
exports.validarCampos = validarCampos;
