import {
    Prisma,
    cliente_asesor_asesor_tipo,
    movimientos_credito_tipo_movimiento,
} from '@prisma/client';
import { prisma } from '../Config/prisma';
import { ClienteServiceError } from '../Model/Cliente';

const TX_OPTIONS = {
    maxWait: 5000,
    timeout: 10000,
};

const ZONA_HORARIA_NEGOCIO = 'America/Mexico_City';
const NOMBRE_CONSTANCIA_DEFAULT = 'Constancia de Situación Fiscal';

const MAX_CODIGO_CLIENTE = 50;
const MAX_NOMBRE = 100;
const MAX_RFC = 13;
const MAX_RAZON_SOCIAL = 80;
const MAX_REGIMEN_FISCAL = 45;
const MAX_TELEFONO_LEGACY = 15;
const MAX_TELEFONO_CONTACTO = 50;
const MAX_NOMBRE_CONTACTO = 150;
const MAX_CORREO_CONTACTO = 300;
const MAX_PUESTO_CONTACTO = 100;
const MAX_CP = 10;
const MAX_NOMBRE_CONSTANCIA = 255;
const MAX_RUTA_CONSTANCIA = 500;
const MAX_MARCAS_ASIGNADAS = 255;
const MAX_REFERENCIA_PAGO = 150;
const MAX_OBSERVACIONES_PAGO = 255;

const clienteVistaInclude = {
    cliente_contactos: {
        where: { estatus: true },
        orderBy: [{ es_principal: 'desc' }, { id: 'asc' }],
    },
    cliente_constancias: {
        where: { estatus: true },
        orderBy: [{ es_principal: 'desc' }, { fecha_constancia: 'desc' }, { id: 'desc' }],
    },
    cliente_asesor: {
        include: {
            asesores: {
                select: {
                    id: true,
                    Nombre: true,
                    app: true,
                    apm: true,
                },
            },
        },
    },
} satisfies Prisma.clientesInclude;

type ClienteConRelaciones = Prisma.clientesGetPayload<{
    include: typeof clienteVistaInclude;
}>;

interface ContactoExtraNormalizado {
    nombre: string | null;
    telefono: string | null;
    correo: string | null;
    puesto: string | null;
}

interface ConstanciaExtraNormalizada {
    nombre: string;
    ruta: string;
    fecha: Date;
}

interface AsesorAsignadoNormalizado {
    id_asesor: number;
    asesor_tipo: cliente_asesor_asesor_tipo | null;
    marcas_asignadas: string;
}

function obtenerHoyNegocioISO(): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: ZONA_HORARIA_NEGOCIO,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

function parsearFechaISO(valor: unknown, nombreCampo: string): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    const texto = String(valor).trim();
    if (texto === '' || texto === 'null' || texto === 'undefined') {
        return null;
    }

    const soloFecha = texto.length >= 10 ? texto.slice(0, 10) : texto;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(soloFecha)) {
        throw new ClienteServiceError(
            `El campo ${nombreCampo} debe tener el formato YYYY-MM-DD.`,
            400
        );
    }

    const [anio, mes, dia] = soloFecha.split('-').map(Number);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));
    if (
        fecha.getUTCFullYear() !== anio ||
        fecha.getUTCMonth() !== mes - 1 ||
        fecha.getUTCDate() !== dia
    ) {
        throw new ClienteServiceError(`La fecha en ${nombreCampo} no es válida.`, 400);
    }

    return soloFecha;
}

function convertirISOADateUTC(fechaISO: string): Date {
    return new Date(`${fechaISO}T00:00:00.000Z`);
}

function formatearFechaDMY(fechaISO: string): string {
    const [anio, mes, dia] = fechaISO.split('-');
    return `${dia}/${mes}/${anio}`;
}

function formatearMoneda(monto: number): string {
    return monto.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function limpiarTextoOpcional(valor: unknown, maxLongitud?: number, nombreCampo?: string): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    const texto = String(valor).trim();
    if (texto === '' || texto === 'null' || texto === 'undefined') {
        return null;
    }

    if (maxLongitud !== undefined && texto.length > maxLongitud) {
        throw new ClienteServiceError(
            `El campo ${nombreCampo || 'ingresado'} no puede superar los ${maxLongitud} caracteres.`,
            400
        );
    }

    return texto;
}

function normalizarCodigoClienteObligatorio(valor: unknown, mensajeVacio: string): string {
    if (valor === undefined || valor === null || typeof valor !== 'string') {
        throw new ClienteServiceError(mensajeVacio, 400);
    }

    const limpio = valor.trim();
    if (limpio === '' || limpio.toLowerCase() === 'null' || limpio.toLowerCase() === 'undefined') {
        throw new ClienteServiceError(mensajeVacio, 400);
    }

    if (limpio.length > MAX_CODIGO_CLIENTE) {
        throw new ClienteServiceError(
            'El código del cliente no puede superar los 50 caracteres.',
            400
        );
    }

    return limpio;
}

function normalizarTieneCredito(valor: unknown): 0 | 1 {
    if (valor === true || valor === 1 || valor === '1' || valor === 'true') {
        return 1;
    }
    if (valor === false || valor === 0 || valor === '0' || valor === 'false') {
        return 0;
    }
    throw new ClienteServiceError('Debe indicar si el cliente tiene crédito autorizado.', 400);
}

function mapearAsesorTipoAPrisma(valor: unknown): cliente_asesor_asesor_tipo | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    const texto = String(valor).trim();
    if (texto === '') {
        return null;
    }

    if (texto === 'Asesor propio' || texto === 'Asesor_propio') {
        return cliente_asesor_asesor_tipo.Asesor_propio;
    }

    if (texto === 'Asignado por la sucursal' || texto === 'Asignado_por_la_sucursal') {
        return cliente_asesor_asesor_tipo.Asignado_por_la_sucursal;
    }

    throw new ClienteServiceError(
        'Tipo de asesor no válido. Debe ser "Asesor propio" o "Asignado por la sucursal".',
        400
    );
}

function mapearAsesorTipoAFront(valor: cliente_asesor_asesor_tipo | null | undefined): string {
    if (valor === cliente_asesor_asesor_tipo.Asesor_propio) {
        return 'Asesor propio';
    }
    if (valor === cliente_asesor_asesor_tipo.Asignado_por_la_sucursal) {
        return 'Asignado por la sucursal';
    }
    return '';
}

function parsearArregloJsonOpcional(valor: unknown): any[] | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (Array.isArray(valor)) {
        return valor;
    }

    if (typeof valor === 'string') {
        const limpio = valor.trim();
        if (limpio === '' || limpio === 'null' || limpio === 'undefined') {
            return null;
        }
        try {
            const parsed = JSON.parse(limpio);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    return null;
}

function normalizarContactosExtra(raw: unknown): ContactoExtraNormalizado[] | null {
    const lista = parsearArregloJsonOpcional(raw);
    if (lista === null) {
        return null;
    }

    const resultado: ContactoExtraNormalizado[] = [];
    for (const item of lista) {
        if (!item || Number(item.es_principal) === 1) {
            continue;
        }

        const nombre = limpiarTextoOpcional(
            item.nombre ?? item.nombre_contacto,
            MAX_NOMBRE_CONTACTO,
            'nombre de contacto'
        );
        const telefono = limpiarTextoOpcional(
            item.telefono,
            MAX_TELEFONO_CONTACTO,
            'teléfono de contacto'
        );
        const correo = limpiarTextoOpcional(
            item.correo,
            MAX_CORREO_CONTACTO,
            'correo de contacto'
        );
        const puesto = limpiarTextoOpcional(
            item.puesto,
            MAX_PUESTO_CONTACTO,
            'puesto de contacto'
        );

        if (nombre !== null || telefono !== null || correo !== null) {
            resultado.push({ nombre, telefono, correo, puesto });
        }
    }

    return resultado;
}

function normalizarConstanciasExtra(raw: unknown): ConstanciaExtraNormalizada[] | null {
    const lista = parsearArregloJsonOpcional(raw);
    if (lista === null) {
        return null;
    }

    const resultado: ConstanciaExtraNormalizada[] = [];
    for (const item of lista) {
        if (!item || Number(item.es_principal) === 1) {
            continue;
        }

        const ruta = limpiarTextoOpcional(
            item.ruta ?? item.ruta_constancia,
            MAX_RUTA_CONSTANCIA,
            'ruta de constancia'
        );
        if (!ruta) {
            continue;
        }

        const nombre =
            limpiarTextoOpcional(
                item.nombre ?? item.nombre_constancia,
                MAX_NOMBRE_CONSTANCIA,
                'nombre de constancia'
            ) ?? NOMBRE_CONSTANCIA_DEFAULT;

        const fechaCruda = item.fecha ?? item.fecha_constancia;
        let fecha = new Date();
        if (fechaCruda) {
            const parsed = new Date(fechaCruda);
            if (!Number.isNaN(parsed.getTime())) {
                fecha = parsed;
            }
        }

        resultado.push({ nombre, ruta, fecha });
    }

    return resultado;
}

function normalizarAsesoresAsignados(asesoresAsignados: any[] = []): AsesorAsignadoNormalizado[] {
    const mapaPorAsesor = new Map<number, AsesorAsignadoNormalizado>();

    for (const rel of asesoresAsignados) {
        if (!rel || !rel.id_asesor) {
            continue;
        }

        const idAsesor = Number(rel.id_asesor);
        if (!Number.isInteger(idAsesor) || idAsesor <= 0) {
            continue;
        }

        const marcasTexto = Array.isArray(rel.marcasArray)
            ? rel.marcasArray
                  .map((m: unknown) => String(m).trim())
                  .filter(Boolean)
                  .join(', ')
            : String(rel.marcas_asignadas || '').trim();

        mapaPorAsesor.set(idAsesor, {
            id_asesor: idAsesor,
            asesor_tipo: mapearAsesorTipoAPrisma(rel.asesor_tipo),
            marcas_asignadas: marcasTexto.slice(0, MAX_MARCAS_ASIGNADAS),
        });
    }

    return Array.from(mapaPorAsesor.values());
}

function construirNombreAsesor(asesor?: {
    Nombre: string | null;
    app: string | null;
    apm: string | null;
} | null): string {
    if (!asesor) {
        return '';
    }
    return [asesor.Nombre, asesor.app, asesor.apm]
        .map((parte) => parte?.trim())
        .filter((parte): parte is string => Boolean(parte))
        .join(' ');
}

function mapearClienteVista(registro: ClienteConRelaciones) {
    const contactosActivos = registro.cliente_contactos;
    const constanciasActivas = registro.cliente_constancias;

    const contactoPrincipal =
        contactosActivos.find((cc) => cc.es_principal) ?? null;

    const constanciaPrincipal =
        constanciasActivas
            .filter((cf) => cf.es_principal)
            .sort((a, b) => a.id - b.id)[0] ?? null;

    const limiteCredito = registro.limite_credito !== null ? Number(registro.limite_credito) : 0;
    const creditoUtilizado = Number(registro.credito_utilizado ?? 0);
    const creditoDisponible = Math.max(Number((limiteCredito - creditoUtilizado).toFixed(2)), 0);

    const idsAsesoresSet = new Set<number>();
    const nombresAsesoresSet = new Set<string>();
    const marcasSet = new Set<string>();

    for (const rel of registro.cliente_asesor) {
        if (rel.asesores) {
            idsAsesoresSet.add(rel.asesores.id);
            const nombreCompleto = construirNombreAsesor(rel.asesores);
            if (nombreCompleto) {
                nombresAsesoresSet.add(nombreCompleto);
            }
        }
        if (rel.marcas_asignadas !== null && rel.marcas_asignadas !== undefined) {
            marcasSet.add(rel.marcas_asignadas);
        }
    }

    return {
        id: registro.id,
        codigo_cliente: registro.codigo_cliente,
        Nombre: registro.Nombre,
        RFC: registro.RFC,
        Razon_social: registro.Razon_social,
        Regimen_fiscal: registro.Regimen_Fiscal,
        Direccion: registro.Direccion,
        contacto_principal: contactoPrincipal?.telefono ?? registro.contacto_principal ?? null,
        nombre_contacto: contactoPrincipal?.nombre_contacto ?? registro.nombre_contacto ?? null,
        correo_contacto: contactoPrincipal?.correo ?? registro.correo_contacto ?? null,
        CP: registro.CP,
        nombre_constancia: constanciaPrincipal?.nombre_constancia ?? registro.nombre_constancia ?? null,
        ruta_constancia: constanciaPrincipal?.ruta_constancia ?? registro.ruta_constancia ?? null,
        fecha_constancia: constanciaPrincipal?.fecha_constancia ?? registro.fecha_constancia ?? null,
        Estatus: registro.Estatus,
        fecha_registro: registro.fecha_registro,
        tiene_credito: registro.tiene_credito ? 1 : 0,
        limite_credito: limiteCredito,
        credito_utilizado: creditoUtilizado,
        credito_disponible: creditoDisponible,
        fecha_vencimiento_credito: registro.fecha_vencimiento_credito,
        total_contactos: contactosActivos.length,
        total_constancias: constanciasActivas.length,
        contactos: contactosActivos.map((cc) => ({
            id: cc.id,
            id_cliente: cc.id_cliente,
            nombre: cc.nombre_contacto,
            telefono: cc.telefono,
            correo: cc.correo,
            puesto: cc.puesto,
            es_principal: cc.es_principal ? 1 : 0,
            estatus: cc.estatus ? 1 : 0,
            fecha_registro: cc.fecha_registro,
        })),
        constancias: constanciasActivas.map((cf) => ({
            id: cf.id,
            id_cliente: cf.id_cliente,
            nombre: cf.nombre_constancia,
            ruta: cf.ruta_constancia,
            fecha: cf.fecha_constancia,
            es_principal: cf.es_principal ? 1 : 0,
            estatus: cf.estatus ? 1 : 0,
        })),
        ids_asesores: idsAsesoresSet.size > 0 ? Array.from(idsAsesoresSet).join(',') : null,
        Nombres_asesores:
            nombresAsesoresSet.size > 0 ? Array.from(nombresAsesoresSet).join(', ') : null,
        Marcas_asignadas_todas:
            marcasSet.size > 0 ? Array.from(marcasSet).join(' | ') : null,
    };
}

export class ClienteService {
    static async obtenerClientes(
        pagina: number = 1,
        limite: number = 6,
        idAsesorFiltro: number = 0
    ) {
        const paginaSegura = pagina >= 1 ? pagina : 1;
        const limiteSeguro = Math.min(Math.max(limite, 1), 100);
        const skip = (paginaSegura - 1) * limiteSeguro;

        const where: Prisma.clientesWhereInput =
            idAsesorFiltro > 0
                ? {
                      cliente_asesor: {
                          some: { id_asesor: idAsesorFiltro },
                      },
                  }
                : {};

        const [registros, total] = await prisma.$transaction([
            prisma.clientes.findMany({
                where,
                include: clienteVistaInclude,
                orderBy: { id: 'desc' },
                take: limiteSeguro,
                skip,
            }),
            prisma.clientes.count({ where }),
        ]);

        return {
            clientes: registros.map(mapearClienteVista),
            total,
            paginas: Math.ceil(total / limiteSeguro),
            paginaActual: paginaSegura,
        };
    }

    static async obtenerClientePorId(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const registro = await prisma.clientes.findUnique({
            where: { id },
            include: clienteVistaInclude,
        });

        if (!registro) {
            return null;
        }

        const clienteBase = mapearClienteVista(registro);

        const asesoresAsignados =
            registro.cliente_asesor.length > 0
                ? registro.cliente_asesor.map((rel) => {
                      const marcasTexto = rel.marcas_asignadas || '';
                      return {
                          id_asesor: rel.id_asesor.toString(),
                          nombre_asesor: construirNombreAsesor(rel.asesores) || 'Asesor sin nombre',
                          asesor_tipo: mapearAsesorTipoAFront(rel.asesor_tipo),
                          marcasArray: marcasTexto
                              .split(',')
                              .map((m) => m.trim())
                              .filter((m) => m.length > 0),
                          marcas_asignadas: marcasTexto,
                      };
                  })
                : [
                      {
                          id_asesor: '',
                          nombre_asesor: '',
                          asesor_tipo: '',
                          marcasArray: [],
                          marcas_asignadas: '',
                      },
                  ];

        return {
            ...clienteBase,
            asesoresAsignados,
        };
    }

    static async buscaryfiltrarClientes(
        busqueda: string | null,
        estatus: number | null,
        pagina: number = 1,
        limite: number = 6,
        idAsesor: number | null = null
    ) {
        const paginaSegura = pagina >= 1 ? pagina : 1;
        const limiteSeguro = Math.min(Math.max(limite, 1), 100);
        const skip = (paginaSegura - 1) * limiteSeguro;

        const textoBusqueda = busqueda ? busqueda.trim() : '';
        const condicionesAnd: Prisma.clientesWhereInput[] = [];

        if (textoBusqueda.length > 0) {
            condicionesAnd.push({
                OR: [
                    { Nombre: { contains: textoBusqueda } },
                    { RFC: { contains: textoBusqueda } },
                ],
            });
        }

        if (estatus !== null && !Number.isNaN(estatus)) {
            condicionesAnd.push({ Estatus: estatus });
        }

        if (idAsesor !== null && !Number.isNaN(idAsesor) && idAsesor > 0) {
            condicionesAnd.push({
                cliente_asesor: {
                    some: { id_asesor: idAsesor },
                },
            });
        }

        const where: Prisma.clientesWhereInput =
            condicionesAnd.length > 0 ? { AND: condicionesAnd } : {};

        const [registros, total] = await prisma.$transaction([
            prisma.clientes.findMany({
                where,
                include: clienteVistaInclude,
                orderBy: { id: 'desc' },
                take: limiteSeguro,
                skip,
            }),
            prisma.clientes.count({ where }),
        ]);

        return {
            clientes: registros.map(mapearClienteVista),
            total,
            paginas: Math.ceil(total / limiteSeguro),
            paginaActual: paginaSegura,
        };
    }

    static async eliminarCliente(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        await prisma.$transaction(async (tx) => {
            const cliente = await tx.clientes.findUnique({
                where: { id },
                select: { id: true },
            });

            if (!cliente) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            await tx.clientes.update({
                where: { id },
                data: { Estatus: 0 },
            });
        }, TX_OPTIONS);

        return {
            affectedRows: 1,
            mensaje: 'Cliente desactivado correctamente.',
        };
    }

    static async activarCliente(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        await prisma.$transaction(async (tx) => {
            const cliente = await tx.clientes.findUnique({
                where: { id },
                select: { id: true },
            });

            if (!cliente) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            await tx.clientes.update({
                where: { id },
                data: { Estatus: 1 },
            });
        }, TX_OPTIONS);

        return {
            affectedRows: 1,
            mensaje: 'Cliente activado correctamente.',
        };
    }

    static async countClientesActivos() {
        const totalActivos = await prisma.clientes.count({
            where: { Estatus: 1 },
        });

        return { total_activos: totalActivos };
    }

    static async agregarCliente(cliente: any, asesoresAsignados: any[] = []) {
        const codigoCliente = normalizarCodigoClienteObligatorio(
            cliente.codigo_cliente,
            'Debe ingresar el código del cliente.'
        );

        const tieneCreditoNum = normalizarTieneCredito(
            cliente.tiene_credito !== undefined ? cliente.tiene_credito : 0
        );

        let limiteCreditoFinal = 0;
        let fechaVencimientoDate: Date | null = null;

        if (tieneCreditoNum === 1) {
            const limiteNum = Number(cliente.limite_credito);
            if (!Number.isFinite(limiteNum) || limiteNum <= 0) {
                throw new ClienteServiceError('El límite de crédito debe ser mayor a $0.', 400);
            }

            const fechaVencISO = parsearFechaISO(
                cliente.fecha_vencimiento_credito,
                'fecha_vencimiento_credito'
            );
            if (!fechaVencISO) {
                throw new ClienteServiceError(
                    'Debe capturar una fecha de vencimiento para el crédito.',
                    400
                );
            }

            const hoyISO = obtenerHoyNegocioISO();
            if (fechaVencISO <= hoyISO) {
                throw new ClienteServiceError(
                    'La fecha de vencimiento del crédito debe ser posterior a hoy.',
                    400
                );
            }

            limiteCreditoFinal = limiteNum;
            fechaVencimientoDate = convertirISOADateUTC(fechaVencISO);
        }

        const nombre = limpiarTextoOpcional(cliente.Nombre, MAX_NOMBRE, 'Nombre');
        const rfc = limpiarTextoOpcional(cliente.RFC, MAX_RFC, 'RFC');
        const razonSocial = limpiarTextoOpcional(
            cliente.Razon_social,
            MAX_RAZON_SOCIAL,
            'Razon_social'
        );
        const regimenFiscal = limpiarTextoOpcional(
            cliente.Regimen_fiscal ?? cliente.Regimen_Fiscal,
            MAX_REGIMEN_FISCAL,
            'Regimen_fiscal'
        );
        const direccion = limpiarTextoOpcional(cliente.Direccion);
        const telefonoCompleto = limpiarTextoOpcional(
            cliente.contacto_principal,
            MAX_TELEFONO_CONTACTO,
            'contacto_principal'
        );
        const telefonoLegacy = telefonoCompleto
            ? telefonoCompleto.slice(0, MAX_TELEFONO_LEGACY)
            : null;
        const nombreContacto = limpiarTextoOpcional(
            cliente.nombre_contacto,
            MAX_NOMBRE_CONTACTO,
            'nombre_contacto'
        );
        const correoContacto = limpiarTextoOpcional(
            cliente.correo_contacto,
            MAX_CORREO_CONTACTO,
            'correo_contacto'
        );
        const cp = limpiarTextoOpcional(cliente.CP, MAX_CP, 'CP');
        const nombreConstancia = limpiarTextoOpcional(
            cliente.nombre_constancia,
            MAX_NOMBRE_CONSTANCIA,
            'nombre_constancia'
        );
        const rutaConstancia = limpiarTextoOpcional(
            cliente.ruta_constancia,
            MAX_RUTA_CONSTANCIA,
            'ruta_constancia'
        );

        const contactosExtra = normalizarContactosExtra(cliente.contactos);
        const constanciasExtra = normalizarConstanciasExtra(cliente.constancias);
        const asesoresNormalizados = normalizarAsesoresAsignados(asesoresAsignados);

        const hoyDate = convertirISOADateUTC(obtenerHoyNegocioISO());
        const ahora = new Date();

        const nuevoId = await prisma.$transaction(async (tx) => {
            const duplicado = await tx.clientes.findUnique({
                where: { codigo_cliente: codigoCliente },
                select: { id: true },
            });

            if (duplicado) {
                throw new ClienteServiceError(
                    'El código del cliente ya se encuentra registrado.',
                    409
                );
            }

            if (asesoresNormalizados.length > 0) {
                const ids = asesoresNormalizados.map((a) => a.id_asesor);
                const asesoresExistentes = await tx.asesores.findMany({
                    where: { id: { in: ids } },
                    select: { id: true },
                });
                if (asesoresExistentes.length !== ids.length) {
                    throw new ClienteServiceError(
                        'Uno o más asesores asignados no existen.',
                        400
                    );
                }
            }

            const clienteCreado = await tx.clientes.create({
                data: {
                    codigo_cliente: codigoCliente,
                    Nombre: nombre,
                    RFC: rfc,
                    Razon_social: razonSocial,
                    Regimen_Fiscal: regimenFiscal,
                    Direccion: direccion,
                    contacto_principal: telefonoLegacy,
                    nombre_contacto: nombreContacto,
                    correo_contacto: correoContacto,
                    CP: cp,
                    nombre_constancia: nombreConstancia ?? '',
                    ruta_constancia: rutaConstancia ?? '',
                    fecha_constancia: rutaConstancia ? ahora : null,
                    Estatus: 1,
                    fecha_registro: hoyDate,
                    tiene_credito: tieneCreditoNum === 1,
                    limite_credito: new Prisma.Decimal(limiteCreditoFinal.toFixed(2)),
                    credito_utilizado: new Prisma.Decimal('0.00'),
                    fecha_vencimiento_credito: fechaVencimientoDate,
                },
                select: { id: true },
            });

            const idCliente = clienteCreado.id;

            if (nombreContacto !== null || telefonoCompleto !== null || correoContacto !== null) {
                await tx.cliente_contactos.create({
                    data: {
                        id_cliente: idCliente,
                        nombre_contacto: nombreContacto,
                        telefono: telefonoCompleto,
                        correo: correoContacto,
                        puesto: null,
                        es_principal: true,
                        estatus: true,
                    },
                });
            }

            if (contactosExtra && contactosExtra.length > 0) {
                await tx.cliente_contactos.createMany({
                    data: contactosExtra.map((c) => ({
                        id_cliente: idCliente,
                        nombre_contacto: c.nombre,
                        telefono: c.telefono,
                        correo: c.correo,
                        puesto: c.puesto,
                        es_principal: false,
                        estatus: true,
                    })),
                });
            }

            if (rutaConstancia) {
                await tx.cliente_constancias.create({
                    data: {
                        id_cliente: idCliente,
                        nombre_constancia: nombreConstancia ?? NOMBRE_CONSTANCIA_DEFAULT,
                        ruta_constancia: rutaConstancia,
                        fecha_constancia: ahora,
                        es_principal: true,
                        estatus: true,
                    },
                });
            }

            if (constanciasExtra && constanciasExtra.length > 0) {
                await tx.cliente_constancias.createMany({
                    data: constanciasExtra.map((cf) => ({
                        id_cliente: idCliente,
                        nombre_constancia: cf.nombre,
                        ruta_constancia: cf.ruta,
                        fecha_constancia: cf.fecha,
                        es_principal: false,
                        estatus: true,
                    })),
                });
            }

            if (asesoresNormalizados.length > 0) {
                await tx.cliente_asesor.createMany({
                    data: asesoresNormalizados.map((rel) => ({
                        id_cliente: idCliente,
                        id_asesor: rel.id_asesor,
                        asesor_tipo: rel.asesor_tipo,
                        marcas_asignadas: rel.marcas_asignadas,
                    })),
                });
            }

            return idCliente;
        }, TX_OPTIONS);

        return {
            id: nuevoId,
            mensaje: 'Cliente agregado correctamente',
        };
    }

    static async actualizarCliente(id: number, cliente: any, asesoresAsignados: any[] = []) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const codigoCliente = normalizarCodigoClienteObligatorio(
            cliente.codigo_cliente,
            'Debe ingresar el código del cliente.'
        );

        const tieneCreditoNum = normalizarTieneCredito(
            cliente.tiene_credito !== undefined ? cliente.tiene_credito : 0
        );

        const nombre = limpiarTextoOpcional(cliente.Nombre, MAX_NOMBRE, 'Nombre');
        const rfc = limpiarTextoOpcional(cliente.RFC, MAX_RFC, 'RFC');
        const razonSocial = limpiarTextoOpcional(
            cliente.Razon_social,
            MAX_RAZON_SOCIAL,
            'Razon_social'
        );
        const regimenFiscal = limpiarTextoOpcional(
            cliente.Regimen_fiscal ?? cliente.Regimen_Fiscal,
            MAX_REGIMEN_FISCAL,
            'Regimen_fiscal'
        );
        const direccion = limpiarTextoOpcional(cliente.Direccion);
        const telefonoCompleto = limpiarTextoOpcional(
            cliente.contacto_principal,
            MAX_TELEFONO_CONTACTO,
            'contacto_principal'
        );
        const telefonoLegacy = telefonoCompleto
            ? telefonoCompleto.slice(0, MAX_TELEFONO_LEGACY)
            : null;
        const nombreContacto = limpiarTextoOpcional(
            cliente.nombre_contacto,
            MAX_NOMBRE_CONTACTO,
            'nombre_contacto'
        );
        const correoContacto = limpiarTextoOpcional(
            cliente.correo_contacto,
            MAX_CORREO_CONTACTO,
            'correo_contacto'
        );
        const cp = limpiarTextoOpcional(cliente.CP, MAX_CP, 'CP');
        const nombreConstancia = limpiarTextoOpcional(
            cliente.nombre_constancia,
            MAX_NOMBRE_CONSTANCIA,
            'nombre_constancia'
        );
        const rutaConstancia = limpiarTextoOpcional(
            cliente.ruta_constancia,
            MAX_RUTA_CONSTANCIA,
            'ruta_constancia'
        );

        const contactosExtra = normalizarContactosExtra(cliente.contactos);
        const constanciasExtra = normalizarConstanciasExtra(cliente.constancias);
        const asesoresNormalizados = normalizarAsesoresAsignados(asesoresAsignados);

        const hoyISO = obtenerHoyNegocioISO();
        const ahora = new Date();

        await prisma.$transaction(async (tx) => {
            const filasCliente = await tx.$queryRaw<
                Array<{
                    id: number;
                    credito_utilizado: Prisma.Decimal | null;
                    ruta_constancia: string | null;
                    fecha_constancia: Date | null;
                }>
            >`
                SELECT id, credito_utilizado, ruta_constancia, fecha_constancia
                FROM clientes
                WHERE id = ${id}
                FOR UPDATE
            `;

            if (filasCliente.length === 0) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const clienteActual = filasCliente[0];
            const creditoUtilizado = Number(clienteActual.credito_utilizado ?? 0);

            const codigoDuplicado = await tx.clientes.findFirst({
                where: {
                    codigo_cliente: codigoCliente,
                    id: { not: id },
                },
                select: { id: true },
            });

            if (codigoDuplicado) {
                throw new ClienteServiceError(
                    'El código del cliente ya está asignado a otro cliente.',
                    409
                );
            }

            let limiteFinal = 0;
            let fechaVencFinal: Date | null = null;

            if (tieneCreditoNum === 0) {
                if (creditoUtilizado > 0) {
                    throw new ClienteServiceError(
                        'No se puede desactivar el crédito porque el cliente tiene saldo pendiente.',
                        400
                    );
                }
            } else {
                const limiteNum = Number(cliente.limite_credito);
                if (!Number.isFinite(limiteNum) || limiteNum <= 0) {
                    throw new ClienteServiceError('El límite de crédito debe ser mayor a $0.', 400);
                }
                if (limiteNum < creditoUtilizado) {
                    throw new ClienteServiceError(
                        'El límite de crédito no puede ser menor al saldo actualmente utilizado.',
                        400
                    );
                }

                const fechaVencISO = parsearFechaISO(
                    cliente.fecha_vencimiento_credito,
                    'fecha_vencimiento_credito'
                );
                if (!fechaVencISO) {
                    throw new ClienteServiceError(
                        'Debe ingresar una fecha de vencimiento para el crédito.',
                        400
                    );
                }
                if (fechaVencISO <= hoyISO) {
                    throw new ClienteServiceError(
                        'La fecha de vencimiento debe ser posterior a hoy.',
                        400
                    );
                }

                limiteFinal = limiteNum;
                fechaVencFinal = convertirISOADateUTC(fechaVencISO);
            }

            if (asesoresNormalizados.length > 0) {
                const ids = asesoresNormalizados.map((a) => a.id_asesor);
                const asesoresExistentes = await tx.asesores.findMany({
                    where: { id: { in: ids } },
                    select: { id: true },
                });
                if (asesoresExistentes.length !== ids.length) {
                    throw new ClienteServiceError(
                        'Uno o más asesores asignados no existen.',
                        400
                    );
                }
            }

            const rutaAnterior = clienteActual.ruta_constancia ?? '';
            const rutaNueva = rutaConstancia ?? '';
            const fechaConstanciaFinal = !rutaConstancia
                ? null
                : rutaAnterior !== rutaNueva
                  ? ahora
                  : clienteActual.fecha_constancia;

            await tx.clientes.update({
                where: { id },
                data: {
                    codigo_cliente: codigoCliente,
                    Nombre: nombre,
                    RFC: rfc,
                    Razon_social: razonSocial,
                    Regimen_Fiscal: regimenFiscal,
                    Direccion: direccion,
                    contacto_principal: telefonoLegacy,
                    nombre_contacto: nombreContacto,
                    correo_contacto: correoContacto,
                    CP: cp,
                    nombre_constancia: nombreConstancia ?? '',
                    ruta_constancia: rutaNueva,
                    fecha_constancia: fechaConstanciaFinal,
                    tiene_credito: tieneCreditoNum === 1,
                    limite_credito: new Prisma.Decimal(limiteFinal.toFixed(2)),
                    fecha_vencimiento_credito: fechaVencFinal,
                },
            });

            // Sincronizar contacto principal
            const contactosPrincipales = await tx.cliente_contactos.count({
                where: { id_cliente: id, es_principal: true },
            });

            if (nombreContacto === null && telefonoCompleto === null && correoContacto === null) {
                await tx.cliente_contactos.deleteMany({
                    where: { id_cliente: id, es_principal: true },
                });
            } else if (contactosPrincipales > 0) {
                await tx.cliente_contactos.updateMany({
                    where: { id_cliente: id, es_principal: true },
                    data: {
                        nombre_contacto: nombreContacto,
                        telefono: telefonoCompleto,
                        correo: correoContacto,
                        estatus: true,
                    },
                });
            } else {
                await tx.cliente_contactos.create({
                    data: {
                        id_cliente: id,
                        nombre_contacto: nombreContacto,
                        telefono: telefonoCompleto,
                        correo: correoContacto,
                        puesto: null,
                        es_principal: true,
                        estatus: true,
                    },
                });
            }

            // Reemplazar contactos extra si fueron enviados
            if (contactosExtra !== null) {
                await tx.cliente_contactos.deleteMany({
                    where: { id_cliente: id, es_principal: false },
                });

                if (contactosExtra.length > 0) {
                    await tx.cliente_contactos.createMany({
                        data: contactosExtra.map((c) => ({
                            id_cliente: id,
                            nombre_contacto: c.nombre,
                            telefono: c.telefono,
                            correo: c.correo,
                            puesto: c.puesto,
                            es_principal: false,
                            estatus: true,
                        })),
                    });
                }
            }

            // Sincronizar constancia principal
            const constanciasPrincipales = await tx.cliente_constancias.count({
                where: { id_cliente: id, es_principal: true },
            });

            if (!rutaConstancia) {
                await tx.cliente_constancias.deleteMany({
                    where: { id_cliente: id, es_principal: true },
                });
            } else if (constanciasPrincipales > 0) {
                await tx.cliente_constancias.updateMany({
                    where: { id_cliente: id, es_principal: true },
                    data: {
                        nombre_constancia: nombreConstancia ?? NOMBRE_CONSTANCIA_DEFAULT,
                        ruta_constancia: rutaConstancia,
                        estatus: true,
                    },
                });
            } else {
                await tx.cliente_constancias.create({
                    data: {
                        id_cliente: id,
                        nombre_constancia: nombreConstancia ?? NOMBRE_CONSTANCIA_DEFAULT,
                        ruta_constancia: rutaConstancia,
                        fecha_constancia: ahora,
                        es_principal: true,
                        estatus: true,
                    },
                });
            }

            // Reemplazar constancias extra si fueron enviadas
            if (constanciasExtra !== null) {
                await tx.cliente_constancias.deleteMany({
                    where: { id_cliente: id, es_principal: false },
                });

                if (constanciasExtra.length > 0) {
                    await tx.cliente_constancias.createMany({
                        data: constanciasExtra.map((cf) => ({
                            id_cliente: id,
                            nombre_constancia: cf.nombre,
                            ruta_constancia: cf.ruta,
                            fecha_constancia: cf.fecha,
                            es_principal: false,
                            estatus: true,
                        })),
                    });
                }
            }

            // Reemplazar asesores asignados de forma atómica dentro de la misma transacción
            await tx.cliente_asesor.deleteMany({
                where: { id_cliente: id },
            });

            if (asesoresNormalizados.length > 0) {
                await tx.cliente_asesor.createMany({
                    data: asesoresNormalizados.map((rel) => ({
                        id_cliente: id,
                        id_asesor: rel.id_asesor,
                        asesor_tipo: rel.asesor_tipo,
                        marcas_asignadas: rel.marcas_asignadas,
                    })),
                });
            }
        }, TX_OPTIONS);

        return {
            mensaje: 'Cliente actualizado correctamente',
        };
    }

    static async subirCSF(
        id_cliente: number,
        nombre_constancia: string,
        ruta_constancia: string
    ) {
        if (!Number.isInteger(id_cliente) || id_cliente <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const rutaLimpia = limpiarTextoOpcional(
            ruta_constancia,
            MAX_RUTA_CONSTANCIA,
            'ruta_constancia'
        );
        if (!rutaLimpia) {
            throw new ClienteServiceError('La ruta de la constancia es obligatoria.', 400);
        }

        const nombreFinal =
            limpiarTextoOpcional(
                nombre_constancia,
                MAX_NOMBRE_CONSTANCIA,
                'nombre_constancia'
            ) ?? NOMBRE_CONSTANCIA_DEFAULT;

        const ahora = new Date();

        return prisma.$transaction(async (tx) => {
            const cliente = await tx.clientes.findUnique({
                where: { id: id_cliente },
                select: { id: true, ruta_constancia: true },
            });

            if (!cliente) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const constanciaPrevia = await tx.cliente_constancias.findFirst({
                where: {
                    id_cliente,
                    es_principal: true,
                    estatus: true,
                },
                orderBy: { id: 'desc' },
                select: { ruta_constancia: true },
            });

            const rutaAnterior =
                constanciaPrevia?.ruta_constancia ?? cliente.ruta_constancia ?? null;

            await tx.cliente_constancias.updateMany({
                where: {
                    id_cliente,
                    es_principal: true,
                },
                data: {
                    es_principal: false,
                },
            });

            await tx.cliente_constancias.create({
                data: {
                    id_cliente,
                    nombre_constancia: nombreFinal,
                    ruta_constancia: rutaLimpia,
                    fecha_constancia: ahora,
                    es_principal: true,
                    estatus: true,
                },
            });

            await tx.clientes.update({
                where: { id: id_cliente },
                data: {
                    nombre_constancia: nombreFinal,
                    ruta_constancia: rutaLimpia,
                    fecha_constancia: ahora,
                },
            });

            return {
                mensaje:
                    'Éxito: Nueva constancia subida correctamente. La constancia anterior se conservó en el historial.',
                ruta_anterior: rutaAnterior,
            };
        }, TX_OPTIONS);
    }

    static async asignarCredito(
        id_cliente: number,
        tiene_credito: boolean,
        limite_credito: number,
        fecha_vencimiento: string | null
    ): Promise<string> {
        if (!Number.isInteger(id_cliente) || id_cliente <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const hoyISO = obtenerHoyNegocioISO();

        return prisma.$transaction(async (tx) => {
            const filasCliente = await tx.$queryRaw<
                Array<{ id: number; credito_utilizado: Prisma.Decimal | null }>
            >`
                SELECT id, credito_utilizado
                FROM clientes
                WHERE id = ${id_cliente}
                FOR UPDATE
            `;

            if (filasCliente.length === 0) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const creditoUtilizado = Number(filasCliente[0].credito_utilizado ?? 0);

            if (!tiene_credito) {
                if (creditoUtilizado > 0) {
                    throw new ClienteServiceError(
                        `No se puede desactivar la línea de crédito. ` +
                            `El cliente tiene un saldo pendiente de $${formatearMoneda(creditoUtilizado)}`,
                        400
                    );
                }

                await tx.clientes.update({
                    where: { id: id_cliente },
                    data: {
                        tiene_credito: false,
                        limite_credito: new Prisma.Decimal('0.00'),
                        fecha_vencimiento_credito: null,
                    },
                });

                return 'Línea de crédito desactivada correctamente.';
            }

            if (!Number.isFinite(limite_credito) || limite_credito <= 0) {
                throw new ClienteServiceError('El límite de crédito debe ser mayor a $0.', 400);
            }

            if (limite_credito < creditoUtilizado) {
                throw new ClienteServiceError(
                    `El nuevo límite no puede ser menor al saldo utilizado. ` +
                        `Saldo utilizado actualmente: $${formatearMoneda(creditoUtilizado)}`,
                    400
                );
            }

            const fechaVencISO = parsearFechaISO(fecha_vencimiento, 'fecha_vencimiento');
            if (!fechaVencISO) {
                throw new ClienteServiceError('Debe capturar una fecha de vencimiento.', 400);
            }

            if (fechaVencISO <= hoyISO) {
                throw new ClienteServiceError(
                    'La fecha de vencimiento debe ser posterior a hoy.',
                    400
                );
            }

            await tx.clientes.update({
                where: { id: id_cliente },
                data: {
                    tiene_credito: true,
                    limite_credito: new Prisma.Decimal(limite_credito.toFixed(2)),
                    fecha_vencimiento_credito: convertirISOADateUTC(fechaVencISO),
                },
            });

            const creditoDisponible = Number((limite_credito - creditoUtilizado).toFixed(2));

            return (
                `Línea de crédito actualizada correctamente. ` +
                `Límite: $${formatearMoneda(limite_credito)} | ` +
                `Utilizado: $${formatearMoneda(creditoUtilizado)} | ` +
                `Disponible: $${formatearMoneda(creditoDisponible)} | ` +
                `Vigente hasta: ${formatearFechaDMY(fechaVencISO)}`
            );
        }, TX_OPTIONS);
    }

    static async registrarPagoCredito(
        idCliente: number,
        monto: number,
        referencia: string | null = null,
        observaciones: string | null = null
    ): Promise<string> {
        if (!Number.isInteger(idCliente) || idCliente <= 0) {
            throw new ClienteServiceError('ID de cliente inválido', 400);
        }

        if (!Number.isFinite(monto) || monto <= 0) {
            throw new ClienteServiceError('El monto del pago debe ser mayor a $0.', 400);
        }

        const referenciaLimpia = limpiarTextoOpcional(
            referencia,
            MAX_REFERENCIA_PAGO,
            'referencia'
        );
        const observacionesLimpias = limpiarTextoOpcional(
            observaciones,
            MAX_OBSERVACIONES_PAGO,
            'observaciones'
        );

        return prisma.$transaction(async (tx) => {
            const filasCliente = await tx.$queryRaw<
                Array<{
                    id: number;
                    limite_credito: Prisma.Decimal | null;
                    credito_utilizado: Prisma.Decimal | null;
                }>
            >`
                SELECT id, limite_credito, credito_utilizado
                FROM clientes
                WHERE id = ${idCliente}
                FOR UPDATE
            `;

            if (filasCliente.length === 0) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const limiteCredito = Number(filasCliente[0].limite_credito ?? 0);
            const creditoUtilizado = Number(filasCliente[0].credito_utilizado ?? 0);

            if (creditoUtilizado <= 0) {
                throw new ClienteServiceError(
                    'El cliente no tiene saldo pendiente de crédito.',
                    400
                );
            }

            if (monto > creditoUtilizado) {
                throw new ClienteServiceError(
                    `El pago no puede ser mayor al saldo pendiente. ` +
                        `Saldo pendiente actual: $${formatearMoneda(creditoUtilizado)}`,
                    400
                );
            }

            const nuevoUtilizado = Number((creditoUtilizado - monto).toFixed(2));
            const creditoDisponible = Number((limiteCredito - nuevoUtilizado).toFixed(2));

            await tx.clientes.update({
                where: { id: idCliente },
                data: {
                    credito_utilizado: new Prisma.Decimal(nuevoUtilizado.toFixed(2)),
                },
            });

            await tx.movimientos_credito.create({
                data: {
                    id_cliente: idCliente,
                    id_pedido: null,
                    tipo_movimiento: movimientos_credito_tipo_movimiento.Pago,
                    monto: new Prisma.Decimal(monto.toFixed(2)),
                    saldo_anterior: new Prisma.Decimal(creditoUtilizado.toFixed(2)),
                    saldo_posterior: new Prisma.Decimal(nuevoUtilizado.toFixed(2)),
                    referencia: referenciaLimpia,
                    observaciones: observacionesLimpias,
                },
            });

            return (
                `Pago registrado correctamente. ` +
                `Pago: $${formatearMoneda(monto)} | ` +
                `Saldo pendiente: $${formatearMoneda(nuevoUtilizado)} | ` +
                `Crédito disponible: $${formatearMoneda(creditoDisponible)}`
            );
        }, TX_OPTIONS);
    }

    static async obtenerMovimientosCredito(idCliente: number) {
        if (!Number.isInteger(idCliente) || idCliente <= 0) {
            throw new ClienteServiceError('ID de cliente inválido', 400);
        }

        const registros = await prisma.movimientos_credito.findMany({
            where: { id_cliente: idCliente },
            orderBy: [{ fecha_movimiento: 'desc' }, { id: 'desc' }],
        });

        return registros.map((mov) => ({
            id: mov.id,
            id_cliente: mov.id_cliente,
            id_pedido: mov.id_pedido,
            tipo_movimiento: mov.tipo_movimiento,
            monto: Number(mov.monto),
            saldo_anterior: Number(mov.saldo_anterior),
            saldo_posterior: Number(mov.saldo_posterior),
            fecha_movimiento: mov.fecha_movimiento,
            referencia: mov.referencia,
            observaciones: mov.observaciones,
        }));
    }

    static async actualizarCodigoCliente(
        idCliente: number,
        codigoCliente: string
    ): Promise<string> {
        if (!Number.isInteger(idCliente) || idCliente <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const codigoLimpio = normalizarCodigoClienteObligatorio(
            codigoCliente,
            'Debe ingresar un código para el cliente.'
        );

        await prisma.$transaction(async (tx) => {
            const cliente = await tx.clientes.findUnique({
                where: { id: idCliente },
                select: { id: true },
            });

            if (!cliente) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const duplicado = await tx.clientes.findFirst({
                where: {
                    codigo_cliente: codigoLimpio,
                    id: { not: idCliente },
                },
                select: { id: true },
            });

            if (duplicado) {
                throw new ClienteServiceError(
                    'El código ingresado ya está asignado a otro cliente.',
                    409
                );
            }

            await tx.clientes.update({
                where: { id: idCliente },
                data: { codigo_cliente: codigoLimpio },
            });
        }, TX_OPTIONS);

        return 'Código del cliente actualizado correctamente.';
    }

    static async actualizarVigenciaCredito(
        idCliente: number,
        fechaVencimiento: string
    ): Promise<string> {
        if (!Number.isInteger(idCliente) || idCliente <= 0) {
            throw new ClienteServiceError('El ID del cliente no es válido.', 400);
        }

        const fechaVencISO = parsearFechaISO(fechaVencimiento, 'fecha_vencimiento_credito');
        if (!fechaVencISO) {
            throw new ClienteServiceError('Debe ingresar una fecha de vencimiento.', 400);
        }

        const hoyISO = obtenerHoyNegocioISO();
        if (fechaVencISO <= hoyISO) {
            throw new ClienteServiceError(
                'La nueva fecha de vencimiento debe ser posterior a hoy.',
                400
            );
        }

        return prisma.$transaction(async (tx) => {
            const filasCliente = await tx.$queryRaw<
                Array<{
                    id: number;
                    tiene_credito: number | null;
                    limite_credito: Prisma.Decimal | null;
                }>
            >`
                SELECT id, tiene_credito, limite_credito
                FROM clientes
                WHERE id = ${idCliente}
                FOR UPDATE
            `;

            if (filasCliente.length === 0) {
                throw new ClienteServiceError('El cliente especificado no existe.', 404);
            }

            const tieneCredito = Number(filasCliente[0].tiene_credito ?? 0);
            const limiteCredito = Number(filasCliente[0].limite_credito ?? 0);

            if (tieneCredito !== 1) {
                throw new ClienteServiceError(
                    'El cliente no tiene una línea de crédito activa. Debe asignarle crédito primero.',
                    400
                );
            }

            if (limiteCredito <= 0) {
                throw new ClienteServiceError(
                    'La línea de crédito del cliente no tiene un límite autorizado válido.',
                    400
                );
            }

            await tx.clientes.update({
                where: { id: idCliente },
                data: {
                    fecha_vencimiento_credito: convertirISOADateUTC(fechaVencISO),
                },
            });

            return `Vigencia del crédito actualizada correctamente hasta el ${formatearFechaDMY(fechaVencISO)}.`;
        }, TX_OPTIONS);
    }
}
