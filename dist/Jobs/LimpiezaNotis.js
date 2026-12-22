"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LimpiezaJob = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const db_1 = __importDefault(require("../Config/db"));
class LimpiezaJob {
    static iniciarMantenimiento() {
        node_cron_1.default.schedule('0 8 * * *', async () => {
            console.log('Iniciando rutina de limpieza de base de datos...');
            try {
                const [resultado] = await db_1.default.query(`
                    DELETE FROM notificaciones 
                    WHERE fecha <= DATE_SUB(NOW(), INTERVAL 3 MONTH)
                `);
                if (resultado.affectedRows > 0) {
                    console.log(`Limpieza completada: Se eliminaron ${resultado.affectedRows} notificaciones antiguas.`);
                }
                else {
                    console.log('Limpieza completada: No hubo notificaciones tan antiguas para eliminar hoy.');
                }
            }
            catch (error) {
                console.error('Error al ejecutar el Cron Job de limpieza:', error);
            }
        }, {
            timezone: "America/Mexico_City"
        });
    }
}
exports.LimpiezaJob = LimpiezaJob;
