"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validarPDFReal = validarPDFReal;
const fs_1 = __importDefault(require("fs"));
const FIRMA_PDF = '%PDF-';
function validarPDFReal(req, res, next) {
    if (!req.file) {
        return next();
    }
    try {
        const encabezado = req.file.path
            ? fs_1.default.readFileSync(req.file.path).subarray(0, 5)
            : req.file.buffer.subarray(0, 5);
        const firma = encabezado.toString('ascii');
        if (firma !== FIRMA_PDF) {
            if (req.file.path && fs_1.default.existsSync(req.file.path)) {
                fs_1.default.unlinkSync(req.file.path);
            }
            return res.status(400).json({ error: 'El archivo no es un PDF válido (falló la verificación de contenido).' });
        }
        next();
    }
    catch (error) {
        console.error('Error validando PDF:', error);
        return res.status(500).json({ error: 'No se pudo validar el archivo.' });
    }
}
