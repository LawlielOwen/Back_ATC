"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const NotificacionController_1 = require("../Controller/NotificacionController");
const router = (0, express_1.Router)();
router.put('/notificaciones/leer-todas/:id', NotificacionController_1.NotificacionController.marcarLeidas);
router.get('/notificaciones/:id', NotificacionController_1.NotificacionController.getNotificaciones);
exports.default = router;
