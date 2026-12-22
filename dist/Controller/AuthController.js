"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const Auth_1 = require("../Service/Auth");
const AuthController = async (req, res) => {
    try {
        const { usuario, contra } = req.body;
        const result = await Auth_1.AuthService.login(usuario, contra);
        res.status(200).json({
            mensaje: "Login exitoso",
            token: result.token
        });
    }
    catch (error) {
        console.log(error);
        if (error.message === 'Usuario no encontrado' || error.message === 'Contraseña incorrecta') {
            res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
        }
        else if (error.message === 'USUARIO_INACTIVO') {
            res.status(403).json({ error: 'El usuario está desactivado' });
        }
        else {
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
};
exports.AuthController = AuthController;
