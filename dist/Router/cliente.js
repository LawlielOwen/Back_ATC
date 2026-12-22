"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const ClienteController_1 = require("../Controller/ClienteController");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const multerCSF_1 = require("../middleware/multerCSF");
const validarPDFReal_1 = require("../middleware/validarPDFReal");
const router = (0, express_1.Router)();
const csfDir = path_1.default.join(process.cwd(), 'uploads/CSF');
if (!fs_1.default.existsSync(csfDir)) {
    fs_1.default.mkdirSync(csfDir, { recursive: true });
}
const storageDisk = multer_1.default.diskStorage({
    destination: function (req, file, cb) {
        cb(null, csfDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path_1.default.extname(file.originalname);
        cb(null, 'csf-' + uniqueSuffix + ext);
    }
});
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    }
    else {
        cb(new Error('FORMATO_INVALIDO: Solo se permiten archivos PDF para la CSF.'), false);
    }
};
const limits = { fileSize: 5 * 1024 * 1024 };
const uploadDisk = (0, multer_1.default)({ storage: storageDisk, fileFilter: fileFilter, limits: limits });
const uploadMemory = (0, multer_1.default)({ storage: multer_1.default.memoryStorage(), fileFilter: fileFilter, limits: limits });
router.get('/clientes', ClienteController_1.ClienteController.getClientes);
router.get('/clientes/count', ClienteController_1.ClienteController.contarClientes);
router.get('/clientes/buscar', ClienteController_1.ClienteController.buscaryfiltrarClientes);
router.post('/clientes', uploadDisk.single('archivo'), validarPDFReal_1.validarPDFReal, ClienteController_1.ClienteController.agregarCliente);
router.post('/clientes/procesar-csf', uploadMemory.single('archivo'), validarPDFReal_1.validarPDFReal, ClienteController_1.ClienteController.procesarCSF);
router.get('/clientes/:id', ClienteController_1.ClienteController.getClientePorId);
router.put('/clientes/:id', uploadDisk.single('archivo'), validarPDFReal_1.validarPDFReal, ClienteController_1.ClienteController.actualizarCliente);
router.delete('/clientes/:id', ClienteController_1.ClienteController.eliminarCliente);
router.put('/clientes/:id/activar', ClienteController_1.ClienteController.activarCliente);
router.post('/clientes/:id/CSF', multerCSF_1.uploadRecibo.single('CSF'), validarPDFReal_1.validarPDFReal, ClienteController_1.ClienteController.subirCSF);
router.put('/clientes/:id/credito', ClienteController_1.ClienteController.asignarCredito);
router.post('/clientes/:id/credito/pago', ClienteController_1.ClienteController.registrarPagoCredito);
router.get('/clientes/:id/credito/movimientos', ClienteController_1.ClienteController.obtenerMovimientosCredito);
router.put('/clientes/:id/codigo', ClienteController_1.ClienteController.actualizarCodigoCliente);
router.put('/clientes/:id/credito/vigencia', ClienteController_1.ClienteController.actualizarVigenciaCredito);
exports.default = router;
