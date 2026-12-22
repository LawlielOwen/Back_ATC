"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadRecibo = void 0;
// middleware/upload.ts
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const recibosDir = path_1.default.join(process.cwd(), 'uploads/CSF');
if (!fs_1.default.existsSync(recibosDir)) {
    fs_1.default.mkdirSync(recibosDir, { recursive: true });
}
// 2. Configuración de almacenamiento
const storage = multer_1.default.diskStorage({
    destination: function (req, file, cb) {
        cb(null, recibosDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path_1.default.extname(file.originalname);
        cb(null, 'CSF-' + uniqueSuffix + ext);
    }
});
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    }
    else {
        cb(new Error('FORMATO_INVALIDO: Solo se permiten archivos PDF reales.'), false);
    }
};
exports.uploadRecibo = (0, multer_1.default)({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});
