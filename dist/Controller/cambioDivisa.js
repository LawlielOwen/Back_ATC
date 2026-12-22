"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CambioDivisaController = void 0;
const axios_1 = __importDefault(require("axios"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
class CambioDivisaController {
    static async obtenerTipoCambio(req, res) {
        try {
            const token = process.env.KEY_TOKEN_BANXICO;
            const url = `https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno`;
            const response = await axios_1.default.get(url, {
                headers: { 'Bmx-Token': token }
            });
            const tipoCambio = response.data.bmx.series[0].datos[0].dato;
            return res.status(200).json({ tipo_cambio: parseFloat(tipoCambio) });
        }
        catch (error) {
            console.error('Error al consultar Banxico:', error);
            return res.status(500).json({ error: 'No se pudo obtener el tipo de cambio' });
        }
    }
}
exports.CambioDivisaController = CambioDivisaController;
