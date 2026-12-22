"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const db_1 = __importDefault(require("../Config/db"));
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
class AuthService {
    static async login(username, contra) {
        const [rows] = await db_1.default.query('call login_asesor(?)', [username]);
        const asesor = rows[0];
        if (asesor.length === 0) {
            throw new Error('Usuario no encontrado');
        }
        const asesordata = asesor[0];
        const passValida = await bcrypt_1.default.compare(contra, asesordata.contra);
        if (!passValida) {
            throw new Error('Contraseña incorrecta');
        }
        const payLoad = {
            id: asesordata.id,
            Nombre: asesordata.Nombre,
            app: asesordata.app,
            apm: asesordata.apm,
            telefono: asesordata.telefono,
            usuario: asesordata.usuario,
            Rol: asesordata.Rol,
            Correo: asesordata.Correo
        };
        const key = process.env.JWT_SECRET;
        const token = jsonwebtoken_1.default.sign(payLoad, key, { expiresIn: '8h' });
        return { token };
    }
}
exports.AuthService = AuthService;
