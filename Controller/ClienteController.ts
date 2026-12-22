import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import fs from 'fs';
import { ClienteServiceError } from '../Model/Cliente';
import { ClienteService } from '../Service/Cliente_s';
import { leerPdfSatEstructurado } from './pdfHelper';

function responderError(res: Response, statusCode: number, mensaje: string) {
    return res.status(statusCode).json({ error: mensaje, mensaje });
}

function eliminarArchivoTemporal(req: any) {
    if (req?.file?.path && fs.existsSync(req.file.path)) {
        try {
            fs.unlinkSync(req.file.path);
        } catch (err) {
            console.error('No se pudo limpiar archivo temporal CSF:', err);
        }
    }
}

function parsearIdPositivo(valor: unknown): number | null {
    if (typeof valor !== 'string') {
        return null;
    }
    const limpio = valor.trim();
    if (!/^\d+$/.test(limpio)) {
        return null;
    }
    const numero = Number(limpio);
    return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

function parsearBooleanoCredito(valor: unknown): boolean | null {
    if (valor === true || valor === 1 || valor === '1' || valor === 'true') {
        return true;
    }
    if (valor === false || valor === 0 || valor === '0' || valor === 'false') {
        return false;
    }
    return null;
}

function manejarErrorCliente(
    res: Response,
    error: unknown,
    contextoLog: string,
    mensajeInterno: string
) {
    if (error instanceof ClienteServiceError) {
        return responderError(res, error.statusCode, error.message);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
            const target = String(error.meta?.target || '');
            if (target.includes('codigo_cliente') || target.includes('uk_clientes_codigo_cliente')) {
                return responderError(
                    res,
                    409,
                    'El código del cliente ya se encuentra registrado.'
                );
            }
            return responderError(res, 409, 'El registro ya existe en la base de datos.');
        }

        if (error.code === 'P2025') {
            return responderError(res, 404, 'El cliente especificado no existe.');
        }

        if (error.code === 'P2003') {
            return responderError(
                res,
                400,
                'Referencia inválida en los datos del cliente (verifique asesores).'
            );
        }

        if (error.code === 'P2000') {
            return responderError(
                res,
                400,
                'Uno de los campos excede la longitud máxima permitida.'
            );
        }
    }

    const errAny = error as any;
    if (errAny?.message && typeof errAny.message === 'string') {
        if (errAny.message.includes('FORMATO_INVALIDO')) {
            return responderError(
                res,
                400,
                'Solo se permite subir archivos PDF para la constancia.'
            );
        }
        if (errAny.message === 'File too large') {
            return responderError(
                res,
                400,
                'La constancia es demasiado grande. El límite es 5MB.'
            );
        }
    }

    console.error(`${contextoLog}:`, error);
    return responderError(res, 500, mensajeInterno);
}

function extraerRegimenPorTextoPlano(textoLimpio: string): string {
    const regexBloque = /Reg[ií]menes?:\s*(?:R[eé]gimen\s*Fecha\s*Inicio\s*Fecha\s*Fin\s*)?([\s\S]*?)(?:Obligaciones:|$)/i;
    const matchBloque = textoLimpio.match(regexBloque);

    if (matchBloque && matchBloque[1]) {
        const matchNombre = matchBloque[1].match(/^(.*?)\s*\d{2}\/\d{2}\/\d{4}/);
        if (matchNombre && matchNombre[1].trim()) return matchNombre[1].trim();
    }

    const regexViejo = /(?:R[eé]gimen|R[eé]gimenes):?[\s\S]*?(?=\n|$|Obligaciones)/i;
    const matchViejo = textoLimpio.match(regexViejo);
    return matchViejo ? matchViejo[0].replace(/^Reg[ií]menes?:?\s*/i, '').trim() : '';
}

function extraerTablaRegimenes(itemsPorPagina: any[]): { nombre: string; fechaInicio: string; fechaFin: string } | null {
    const items = itemsPorPagina.flat();
    const normalizar = (s: string) => s.replace(/\s+/g, ' ').trim();

    const idxInicioSeccion = items.findIndex((it: any) =>
        /Reg[ií]menes?:?/i.test(normalizar(it.str))
    );
    if (idxInicioSeccion === -1) return null;

    let idxFinSeccion = items.findIndex((it: any, i: number) =>
        i > idxInicioSeccion && /Obligaciones:?/i.test(normalizar(it.str))
    );
    if (idxFinSeccion === -1) idxFinSeccion = items.length;

    const itemsSeccion = items.slice(idxInicioSeccion + 1, idxFinSeccion);
    if (itemsSeccion.length === 0) return null;

    const TOLERANCIA_Y = 3;
    const filas: any[][] = [];
    let filaActual: any[] = [];
    let yFilaActual: number | null = null;

    for (const it of itemsSeccion) {
        if (yFilaActual === null || Math.abs(it.y - yFilaActual) <= TOLERANCIA_Y) {
            filaActual.push(it);
            if (yFilaActual === null) yFilaActual = it.y;
        } else {
            filas.push(filaActual);
            filaActual = [it];
            yFilaActual = it.y;
        }
    }
    if (filaActual.length > 0) filas.push(filaActual);

    const idxFilaEncabezado = filas.findIndex((fila) => {
        const texto = fila.map((it) => it.str).join(' ');
        return /Fecha/i.test(texto) && /Inicio/i.test(texto) && /Fin/i.test(texto);
    });
    if (idxFilaEncabezado === -1) return null;

    const filaEncabezado = filas[idxFilaEncabezado];
    const itemsFecha = filaEncabezado.filter((it: any) => /Fecha/i.test(it.str));
    if (itemsFecha.length < 2) return null;

    const xColumnaFechaInicio = itemsFecha[0].x;
    const xColumnaFechaFin = itemsFecha[1].x;

    const filasDatos = filas.slice(idxFilaEncabezado + 1);

    const registros = filasDatos
        .map((fila) => {
            const colNombre = fila.filter((it: any) => it.x < xColumnaFechaInicio - 2).map((it: any) => it.str);
            const colFechaInicio = fila
                .filter((it: any) => it.x >= xColumnaFechaInicio - 2 && it.x < xColumnaFechaFin - 2)
                .map((it: any) => it.str);
            const colFechaFin = fila.filter((it: any) => it.x >= xColumnaFechaFin - 2).map((it: any) => it.str);

            return {
                nombre: normalizar(colNombre.join(' ')),
                fechaInicio: normalizar(colFechaInicio.join(' ')),
                fechaFin: normalizar(colFechaFin.join(' ')),
            };
        })
        .filter((r) => r.nombre.length > 0);

    if (registros.length === 0) return null;

    const regexFecha = /\d{2}\/\d{2}\/\d{4}/;
    const registrosUnificados: any[] = [];
    for (const reg of registros) {
        const esContinuacion = !regexFecha.test(reg.fechaInicio) && registrosUnificados.length > 0;
        if (esContinuacion) {
            const anterior = registrosUnificados[registrosUnificados.length - 1];
            anterior.nombre = normalizar(`${anterior.nombre} ${reg.nombre}`);
        } else {
            registrosUnificados.push(reg);
        }
    }

    const vigente = registrosUnificados.find((r) => !regexFecha.test(r.fechaFin));
    if (vigente) return vigente;

    const parsearFecha = (str: string) => {
        const m = str.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (!m) return 0;
        return new Date(`${m[3]}-${m[2]}-${m[1]}`).getTime();
    };
    registrosUnificados.sort((a, b) => parsearFecha(b.fechaInicio) - parsearFecha(a.fechaInicio));
    return registrosUnificados[0];
}

export class ClienteController {
    static async getClientes(req: Request, res: Response) {
        try {
            const pagina = parseInt(req.query.pagina as string, 10) || 1;
            const limite = parseInt(req.query.limite as string, 10) || 6;

            const usuario = req.usuario;
            const idAsesorFiltro = usuario && usuario.Rol === 'Asesor' ? usuario.id : 0;

            const resultado = await ClienteService.obtenerClientes(pagina, limite, idAsesorFiltro);
            return res.status(200).json(resultado);
        } catch (error) {
            return manejarErrorCliente(res, error, 'Error al obtener clientes', 'Error al obtener clientes');
        }
    }

    static async getClientePorId(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const result = await ClienteService.obtenerClientePorId(id);
            if (!result) {
                return responderError(res, 404, 'Cliente no encontrado');
            }

            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al obtener cliente por ID',
                'Error interno del servidor'
            );
        }
    }

    static async agregarCliente(req: any, res: Response) {
        try {
            const cliente = { ...(req.body ?? {}) };

            if (req.file) {
                cliente.nombre_constancia = req.file.originalname;
                cliente.ruta_constancia = `uploads/CSF/${req.file.filename}`;
            } else {
                cliente.nombre_constancia = '';
                cliente.ruta_constancia = '';
            }

            let asesoresAsignados: any[] = [];
            try {
                asesoresAsignados = JSON.parse(req.body?.asesores_json || '[]');
            } catch {
                asesoresAsignados = [];
            }

            const result = await ClienteService.agregarCliente(cliente, asesoresAsignados);
            return res.status(201).json(result);
        } catch (error) {
            eliminarArchivoTemporal(req);
            return manejarErrorCliente(
                res,
                error,
                'Error al agregar cliente',
                'Error interno del servidor al agregar cliente.'
            );
        }
    }

    static async actualizarCliente(req: any, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                eliminarArchivoTemporal(req);
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const cliente = { ...(req.body ?? {}) };

            if (req.file) {
                cliente.nombre_constancia = req.file.originalname;
                cliente.ruta_constancia = `uploads/CSF/${req.file.filename}`;
            } else {
                cliente.nombre_constancia = req.body?.nombre_constancia || '';
                cliente.ruta_constancia = req.body?.ruta_constancia || '';
            }

            let asesoresAsignados: any[] = [];
            try {
                asesoresAsignados = JSON.parse(req.body?.asesores_json || '[]');
            } catch {
                asesoresAsignados = [];
            }

            const result = await ClienteService.actualizarCliente(id, cliente, asesoresAsignados);
            return res.status(200).json(result);
        } catch (error) {
            eliminarArchivoTemporal(req);
            return manejarErrorCliente(
                res,
                error,
                'Error al actualizar cliente',
                'Error interno del servidor al actualizar cliente'
            );
        }
    }

    static async eliminarCliente(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const result = await ClienteService.eliminarCliente(id);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al eliminar cliente',
                'Error interno del servidor'
            );
        }
    }

    static async activarCliente(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const result = await ClienteService.activarCliente(id);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al activar cliente',
                'Error interno del servidor'
            );
        }
    }

    static async buscaryfiltrarClientes(req: Request, res: Response) {
        try {
            const busqueda = (req.query.busqueda as string) || null;
            const estatus =
                req.query.estatus !== undefined && req.query.estatus !== ''
                    ? parseInt(req.query.estatus as string, 10)
                    : null;
            const pagina = parseInt(req.query.pagina as string, 10) || 1;
            const limite = parseInt(req.query.limite as string, 10) || 9;

            const usuario = req.usuario;
            const idAsesorQuery =
                req.query.idAsesor !== undefined && req.query.idAsesor !== ''
                    ? parseInt(req.query.idAsesor as string, 10)
                    : null;

            const idAsesor =
                usuario && usuario.Rol === 'Asesor'
                    ? usuario.id
                    : idAsesorQuery !== null && !Number.isNaN(idAsesorQuery)
                      ? idAsesorQuery
                      : null;

            const result = await ClienteService.buscaryfiltrarClientes(
                busqueda,
                estatus !== null && Number.isNaN(estatus) ? null : estatus,
                pagina,
                limite,
                idAsesor
            );

            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al buscar clientes',
                'Error interno del servidor'
            );
        }
    }

    static async procesarCSF(req: any, res: Response) {
        try {
            if (!req.file) {
                return responderError(res, 400, 'No se subió ningún archivo');
            }
            const dataBuffer = req.file.buffer;
            const { texto: textoPDF, itemsPorPagina } = await leerPdfSatEstructurado(dataBuffer);

            const textoLimpio = textoPDF.replace(/[\r\n"]+/g, ' ').replace(/\s{2,}/g, ' ');

            // ── RFC ──────────────────────────────────────────────────────────────
            const regexRFC = /[A-Z&Ñ]{3,4}\d{6}[A-V1-9][A-Z1-9][0-9A]/i;
            const matchRFC = textoLimpio.match(regexRFC);

            // ── CÓDIGO POSTAL ─────────────────────────────────────────────────────
            const regexCP = /C[oó]digo\s*Postal\s*:?\s*(\d{5})/i;
            const matchCP = textoLimpio.match(regexCP);

            // ── NOMBRE(S) y APELLIDOS (Para Personas Físicas) ──────────────────────
            const matchNombres = textoLimpio.match(/Nombre\(s\):\s*(.+?)(?=\s+PrimerApellido)/i);
            const matchApellido1 = textoLimpio.match(/PrimerApellido:\s*(.+?)(?=\s+SegundoApellido)/i);
            const matchApellido2 = textoLimpio.match(/SegundoApellido:\s*(.+?)(?=\s+(Fecha|CURP|Datos))/i);

            let razonSocialCompuesta = [
                matchNombres ? matchNombres[1].trim() : '',
                matchApellido1 ? matchApellido1[1].trim() : '',
                matchApellido2 ? matchApellido2[1].trim() : '',
            ]
                .filter((p) => p !== '')
                .join(' ');

            if (!razonSocialCompuesta) {
                const matchRazonSocialPM = textoLimpio.match(
                    /Denominaci.n\/Raz.n\s*Social:\s*(.+?)(?=\s*R.gimen\s*Capital)/i
                );
                if (matchRazonSocialPM) {
                    razonSocialCompuesta = matchRazonSocialPM[1].trim();
                }
            }

            const matchNombreComercial = textoLimpio.match(/Nombre\s*Comercial:\s*(.*?)(?=\s*Fecha\s*inicio)/i);

            let nombreComercial = razonSocialCompuesta;
            if (matchNombreComercial && matchNombreComercial[1].trim().length > 0) {
                nombreComercial = matchNombreComercial[1].trim();
            }

            // ── RÉGIMEN FISCAL ────────────────────────────────────────────────────
            let nombreRegimenExtraido = '';
            const registroRegimen = extraerTablaRegimenes(itemsPorPagina);
            if (registroRegimen && registroRegimen.nombre) {
                nombreRegimenExtraido = registroRegimen.nombre;
            } else {
                nombreRegimenExtraido = extraerRegimenPorTextoPlano(textoLimpio);
            }

            const mapaRegimenes: Record<string, string> = {
                'general de ley personas morales': '601',
                'fines no lucrativos': '603',
                'sueldos y salarios': '605',
                arrendamiento: '606',
                'personas físicas con actividades': '612',
                honorarios: '612',
                'incorporación fiscal': '621',
                'simplificado de confianza': '626',
            };

            let codigoRegimen = '';
            if (nombreRegimenExtraido) {
                const fragmentoRegimen = nombreRegimenExtraido.toLowerCase();
                for (const [clave, codigo] of Object.entries(mapaRegimenes)) {
                    if (fragmentoRegimen.includes(clave)) {
                        codigoRegimen = codigo;
                        break;
                    }
                }
            }

            if (!codigoRegimen) {
                console.warn(
                    '[CSF] No se pudo mapear el régimen fiscal. Texto detectado:',
                    nombreRegimenExtraido || '(vacío)'
                );
            }

            // ── DIRECCIÓN ─────────────────────────────────────────────────────────
            const formatearTexto = (texto: string) => {
                if (!texto) return '';

                const textoSeparado = texto
                    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
                    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
                    .replace(/([a-z])([A-Z])/g, '$1 $2');

                return textoSeparado
                    .replace(/\w\S*/g, (palabra) => {
                        const particulas = [
                            'de',
                            'del',
                            'la',
                            'las',
                            'el',
                            'los',
                            'y',
                            'en',
                            'col',
                            'num',
                            'ext',
                            'int',
                        ];
                        const palabraMin = palabra.toLowerCase();

                        if (particulas.includes(palabraMin)) {
                            return palabraMin;
                        }

                        return palabra.charAt(0).toUpperCase() + palabra.substring(1).toLowerCase();
                    })
                    .trim();
            };

            const matchVialidad = textoLimpio.match(
                /Nombre\s*de\s*Vialidad\s*:?\s*(.+?)(?=\s*N[uú]mero\s*Exterior)/i
            );
            const matchNumExt = textoLimpio.match(/N[uú]mero\s*Exterior\s*:?\s*(\w+)/i);
            const matchColonia = textoLimpio.match(
                /Nombre\s*de\s*la\s*Colonia\s*:?\s*(.+?)(?=\s*Nombre\s*de\s*la\s*Localidad)/i
            );
            const matchLocalidad = textoLimpio.match(
                /Nombre\s*de\s*la\s*Localidad\s*:?\s*(.+?)(?=\s*Nombre\s*del\s*Municipio)/i
            );
            const matchEstado = textoLimpio.match(
                /Nombre\s*de\s*la\s*Entidad\s*Federativa\s*:?\s*(.+?)(?=\s*Entre\s*Calle)/i
            );

            const direccionCompuesta = [
                matchVialidad ? formatearTexto(matchVialidad[1]) : '',
                matchNumExt ? `#${formatearTexto(matchNumExt[1])}` : '',
                matchColonia ? `Col. ${formatearTexto(matchColonia[1])}` : '',
                matchLocalidad ? formatearTexto(matchLocalidad[1]) : '',
                matchEstado ? formatearTexto(matchEstado[1]) : '',
            ]
                .filter((p) => p !== '')
                .join(', ');

            return res.status(200).json({
                RFC: matchRFC ? matchRFC[0].trim() : '',
                CP: matchCP ? matchCP[1].trim() : '',
                nombre: nombreComercial,
                razon_social: razonSocialCompuesta,
                regimen_fiscal: codigoRegimen,
                direccion: direccionCompuesta,
                ruta_constancia: req.file.path,
                nombre_constancia: req.file.originalname,
            });
        } catch (error: any) {
            console.error('Error al procesar el PDF:', error);

            const esProblemaDeTexto = error?.message && /no text|empty|scan/i.test(error.message);
            if (esProblemaDeTexto) {
                return responderError(
                    res,
                    500,
                    'El documento parece ser un escaneo. Por favor, sube el PDF original o utiliza el Registro Manual.'
                );
            }
            return res.status(500).json({
                error: 'No se pudo procesar el documento.',
                mensaje: 'No se pudo procesar el documento.',
                detalle: error?.message || 'Error desconocido',
            });
        }
    }

    static async contarClientes(req: Request, res: Response) {
        try {
            const result = await ClienteService.countClientesActivos();
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al contar clientes activos',
                'Error interno del servidor'
            );
        }
    }

    static async subirCSF(req: any, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);

            if (!req.file) {
                return responderError(
                    res,
                    400,
                    'No se ha detectado ningún archivo CSF para subir.'
                );
            }

            if (idCliente === null) {
                eliminarArchivoTemporal(req);
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const nombreConstancia = req.file.originalname;
            const rutaConstancia = `uploads/CSF/${req.file.filename}`;

            const { mensaje } = await ClienteService.subirCSF(
                idCliente,
                nombreConstancia,
                rutaConstancia
            );

            return res.status(200).json({
                mensaje,
                ruta: rutaConstancia,
            });
        } catch (error) {
            eliminarArchivoTemporal(req);
            return manejarErrorCliente(
                res,
                error,
                'Error en subirCSF',
                'Error interno del servidor al procesar la CSF.'
            );
        }
    }

    static async asignarCredito(req: Request, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);
            if (idCliente === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const { tiene_credito, limite_credito, fecha_vencimiento } = req.body ?? {};

            if (tiene_credito === undefined || tiene_credito === null) {
                return responderError(res, 400, 'El campo tiene_credito es obligatorio.');
            }

            const tieneCreditoBool = parsearBooleanoCredito(tiene_credito);
            if (tieneCreditoBool === null) {
                return responderError(
                    res,
                    400,
                    'Debe indicar si el cliente tiene crédito autorizado.'
                );
            }

            const limite =
                limite_credito !== undefined && limite_credito !== null && limite_credito !== ''
                    ? Number(limite_credito)
                    : 0;

            if (Number.isNaN(limite)) {
                return responderError(
                    res,
                    400,
                    'El límite de crédito debe ser un número válido.'
                );
            }

            if (tieneCreditoBool && (!fecha_vencimiento || typeof fecha_vencimiento !== 'string')) {
                return responderError(
                    res,
                    400,
                    'Debe capturar una fecha de vencimiento para autorizar la línea de crédito.'
                );
            }

            const fechaVencimientoFinal = tieneCreditoBool ? fecha_vencimiento : null;

            const mensaje = await ClienteService.asignarCredito(
                idCliente,
                tieneCreditoBool,
                limite,
                fechaVencimientoFinal
            );

            return res.status(200).json({ mensaje });
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al asignar crédito',
                'No se pudo procesar la asignación de crédito.'
            );
        }
    }

    static async obtenerMovimientosCredito(req: Request, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);
            if (idCliente === null) {
                return responderError(res, 400, 'ID de cliente inválido');
            }

            const movimientos = await ClienteService.obtenerMovimientosCredito(idCliente);
            return res.status(200).json({ movimientos });
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al obtener movimientos de crédito',
                'Error interno al obtener el historial de crédito'
            );
        }
    }

    static async registrarPagoCredito(req: Request, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);
            if (idCliente === null) {
                return responderError(res, 400, 'ID de cliente inválido');
            }

            const { monto, referencia, observaciones } = req.body ?? {};
            const montoPago = Number(monto);

            if (Number.isNaN(montoPago) || montoPago <= 0) {
                return responderError(res, 400, 'El monto debe ser mayor a $0');
            }

            const mensaje = await ClienteService.registrarPagoCredito(
                idCliente,
                montoPago,
                referencia || null,
                observaciones || null
            );

            return res.status(200).json({ mensaje });
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al registrar pago de crédito',
                'Error interno del servidor al registrar el pago.'
            );
        }
    }

    static async actualizarCodigoCliente(req: Request, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);
            if (idCliente === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const { codigo_cliente } = req.body ?? {};

            if (
                !codigo_cliente ||
                typeof codigo_cliente !== 'string' ||
                codigo_cliente.trim() === ''
            ) {
                return responderError(res, 400, 'Debe ingresar el código del cliente.');
            }

            if (codigo_cliente.trim().length > 50) {
                return responderError(
                    res,
                    400,
                    'El código del cliente no puede superar los 50 caracteres.'
                );
            }

            const mensaje = await ClienteService.actualizarCodigoCliente(
                idCliente,
                codigo_cliente.trim()
            );

            return res.status(200).json({
                mensaje,
                codigo_cliente: codigo_cliente.trim(),
            });
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al actualizar código del cliente',
                'Error interno del servidor al actualizar el código del cliente.'
            );
        }
    }

    static async actualizarVigenciaCredito(req: Request, res: Response) {
        try {
            const idCliente = parsearIdPositivo(req.params.id);
            if (idCliente === null) {
                return responderError(res, 400, 'El ID del cliente no es válido.');
            }

            const { fecha_vencimiento_credito } = req.body ?? {};

            if (
                !fecha_vencimiento_credito ||
                typeof fecha_vencimiento_credito !== 'string'
            ) {
                return responderError(
                    res,
                    400,
                    'Debe ingresar la nueva fecha de vencimiento.'
                );
            }

            const fechaRegex = /^\d{4}-\d{2}-\d{2}$/;
            if (!fechaRegex.test(fecha_vencimiento_credito)) {
                return responderError(res, 400, 'La fecha debe tener el formato YYYY-MM-DD.');
            }

            const mensaje = await ClienteService.actualizarVigenciaCredito(
                idCliente,
                fecha_vencimiento_credito
            );

            return res.status(200).json({
                mensaje,
                fecha_vencimiento_credito,
            });
        } catch (error) {
            return manejarErrorCliente(
                res,
                error,
                'Error al actualizar vigencia del crédito',
                'Error interno del servidor al actualizar la vigencia del crédito.'
            );
        }
    }
}
