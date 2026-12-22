"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ override: true });
const express_1 = __importDefault(require("express"));
// tarea prorgramada
const NotifJob_1 = require("./Jobs/NotifJob");
const LimpiezaNotis_1 = require("./Jobs/LimpiezaNotis");
// WebSockets
const http_1 = __importDefault(require("http"));
const socket_io_1 = require("socket.io");
// Rutas de los servicios
const health_1 = __importDefault(require("./Router/health"));
const login_1 = __importDefault(require("./Router/login"));
const cliente_1 = __importDefault(require("./Router/cliente"));
const Asesor_1 = __importDefault(require("./Router/Asesor"));
const Producto_1 = __importDefault(require("./Router/Producto"));
const Marca_1 = __importDefault(require("./Router/Marca"));
const Cotizacion_1 = __importDefault(require("./Router/Cotizacion"));
const Movimientos_1 = __importDefault(require("./Router/Movimientos"));
const Vales_1 = __importDefault(require("./Router/Vales"));
const Notificacion_1 = __importDefault(require("./Router/Notificacion"));
const Proveedor_1 = __importDefault(require("./Router/Proveedor"));
const pedidos_1 = __importDefault(require("./Router/pedidos"));
const Metricas_1 = __importDefault(require("./Router/Metricas"));
const Ticket_1 = __importDefault(require("./Router/Ticket"));
const Demos_1 = __importDefault(require("./Router/Demos"));
const Visitas_1 = __importDefault(require("./Router/Visitas"));
const Proyecto_1 = __importDefault(require("./Router/Proyecto"));
// Middleware
const multer_1 = __importDefault(require("multer"));
const cors_1 = __importDefault(require("cors"));
const rate_limit_1 = require("./middleware/rate-limit");
const Auth_middleware_1 = require("./middleware/Auth.middleware ");
const helmet_1 = __importDefault(require("helmet"));
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const path_1 = __importDefault(require("path"));
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({ origin: '*' }));
exports.io = new socket_io_1.Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE']
    }
});
app.use(express_1.default.json());
app.use('/api/login', rate_limit_1.loginLimiter);
app.use('/api/asesores/registro', rate_limit_1.loginLimiter);
app.use('/api/metricas', rate_limit_1.searchLimiter);
app.use('/api', rate_limit_1.standardLimiter);
app.use('/api', health_1.default);
app.use('/api', login_1.default);
app.use('/api', Asesor_1.default);
app.use('/api', Auth_middleware_1.verificarToken);
app.use('/api', Metricas_1.default);
app.use('/api', cliente_1.default);
app.use('/api', Producto_1.default);
app.use('/api', Marca_1.default);
app.use('/api', Notificacion_1.default);
app.use('/api', Cotizacion_1.default);
app.use('/api', Movimientos_1.default);
app.use('/api', Vales_1.default);
app.use('/api', Proveedor_1.default);
app.use('/api', pedidos_1.default);
app.use('/api', Ticket_1.default);
app.use('/api', Demos_1.default);
app.use('/api', Visitas_1.default);
app.use('/api', Proyecto_1.default);
app.use('/uploads', express_1.default.static(path_1.default.join(process.cwd(), 'uploads')));
LimpiezaNotis_1.LimpiezaJob.iniciarMantenimiento();
NotifJob_1.NotificacionesJob.iniciarTareasProgramadas();
exports.io.on('connection', (socket) => {
    socket.on('unirse_a_sala', (datosUsuario) => {
        if (typeof datosUsuario === 'string') {
            try {
                datosUsuario = JSON.parse(datosUsuario);
            }
            catch (e) { }
        }
        if (datosUsuario && datosUsuario.id && datosUsuario.rol) {
            socket.join(`usuario_${datosUsuario.id}`);
            socket.join(`rol_${datosUsuario.rol}`);
        }
        else {
            console.log('Intento de conexión fallido. Datos inválidos:', datosUsuario);
        }
    });
    socket.on('disconnect', () => {
    });
});
server.listen(3000, () => {
    console.log(` Servidor HTTP y WebSockets corriendo en el puerto 3000, BD en: ${process.env.DB_HOST}`);
});
app.use((err, req, res, next) => {
    if (err instanceof multer_1.default.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'El archivo excede el tamaño máximo permitido (5MB).' });
        }
        return res.status(400).json({ error: `Error al subir el archivo: ${err.message}` });
    }
    if (typeof err.message === 'string' && err.message.startsWith('FORMATO_INVALIDO')) {
        return res.status(400).json({ error: err.message });
    }
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});
