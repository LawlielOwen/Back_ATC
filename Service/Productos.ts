import {
    Prisma,
    movimientos_destino,
    movimientos_tipo_movimiento,
    reservas_stock_estatus,
} from '@prisma/client';
import { prisma } from '../Config/prisma';
import { Productos, ProductoServiceError } from '../Model/Productos';

const TX_OPTIONS = {
    maxWait: 5000,
    timeout: 10000,
};

const MAX_LONGITUD_NOMBRE = 100;
const MAX_LONGITUD_CODIGO_NUMERAL = 10;
const MAX_LONGITUD_CODIGO_JAPON = 45;
const MAX_LONGITUD_CODIGO_UBICACION = 20;
const MAX_LONGITUD_DESCRIPCION_UBICACION = 100;

const productoInclude = {
    marca_proveedor: {
        select: {
            Nombre: true,
        },
    },
    estanterias: {
        select: {
            codigo: true,
        },
    },
    cajas: {
        select: {
            codigo: true,
        },
    },
} satisfies Prisma.productosInclude;

type ProductoConRelaciones = Prisma.productosGetPayload<{
    include: typeof productoInclude;
}>;

function mapearProductoVista(registro: ProductoConRelaciones): Productos {
    return {
        id: registro.id,
        Nombre: registro.Nombre ?? '',
        Descripcion: registro.Descripcion ?? null,
        ExtraDescripcion: registro.ExtraDescripcion ?? null,
        Precio: registro.Precio !== null && registro.Precio !== undefined ? Number(registro.Precio) : null,
        Codigo_numeral: registro.Codigo_numeral ?? null,
        Codigo_japon: registro.Codigo_japon ?? null,
        id_estanteria: registro.id_estanteria ?? null,
        Estanteria: registro.estanterias?.codigo ?? registro.Estanteria ?? null,
        id_caja: registro.id_caja ?? null,
        Caja: registro.cajas?.codigo ?? registro.Caja ?? null,
        Stock: registro.Stock ?? null,
        Apartado: registro.Apartado ?? null,
        Estatus: registro.Estatus ?? null,
        id_marca: registro.id_marca ?? null,
        Marca: registro.marca_proveedor?.Nombre ?? null,
    };
}

function parsearEnteroOpcionalPositivo(valor: unknown, nombreCampo: string): number | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor === 'string') {
        const limpio = valor.trim();
        if (limpio === '' || limpio === '0' || limpio === 'null' || limpio === 'undefined') {
            return null;
        }
        const numero = Number(limpio);
        if (!Number.isInteger(numero) || numero <= 0) {
            throw new ProductoServiceError(`Error: El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
        }
        return numero;
    }

    if (typeof valor === 'number') {
        if (valor === 0) {
            return null;
        }
        if (!Number.isInteger(valor) || valor < 0) {
            throw new ProductoServiceError(`Error: El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
        }
        return valor;
    }

    throw new ProductoServiceError(`Error: El campo ${nombreCampo} debe ser un entero positivo válido.`, 400);
}

function parsearEnteroNoNegativo(valor: unknown, nombreCampo: string, porDefecto: number): number {
    if (valor === undefined || valor === null || valor === '') {
        return porDefecto;
    }

    const numero = typeof valor === 'number' ? valor : Number(String(valor).trim());
    if (!Number.isInteger(numero) || numero < 0) {
        throw new ProductoServiceError(`Error: El ${nombreCampo} no puede ser negativo.`, 400);
    }

    return numero;
}

function parsearPrecioOpcional(valor: unknown): Prisma.Decimal | null {
    if (valor === undefined || valor === null || valor === '') {
        return null;
    }

    const numero = typeof valor === 'number' ? valor : Number(String(valor).trim());
    if (!Number.isFinite(numero) || numero < 0) {
        throw new ProductoServiceError('Error: El precio debe ser un número válido mayor o igual a 0.', 400);
    }

    return new Prisma.Decimal(numero.toFixed(2));
}

function normalizarTextoOpcional(valor: unknown, nombreCampo: string, maxLongitud?: number): string | null {
    if (valor === undefined || valor === null) {
        return null;
    }

    if (typeof valor !== 'string') {
        throw new ProductoServiceError(`Error: El campo ${nombreCampo} debe ser texto.`, 400);
    }

    const limpio = valor.trim();
    if (limpio === '') {
        return null;
    }

    if (maxLongitud !== undefined && limpio.length > maxLongitud) {
        throw new ProductoServiceError(
            `Error: El campo ${nombreCampo} no puede superar los ${maxLongitud} caracteres.`,
            400
        );
    }

    return limpio;
}

function extraerPrefijoNumericoMysql(codigo: string): number {
    const match = codigo.trim().match(/^\d+/);
    return match ? Number(match[0]) : 0;
}

function compararCodigoEstanteria(codigoA: string, codigoB: string): number {
    const numA = extraerPrefijoNumericoMysql(codigoA);
    const numB = extraerPrefijoNumericoMysql(codigoB);
    if (numA !== numB) {
        return numA - numB;
    }
    return codigoA.localeCompare(codigoB, 'es');
}

async function validarUbicacionesYMarca(
    tx: Prisma.TransactionClient,
    idEstanteria: number | null,
    idCaja: number | null,
    idMarca: number | null
) {
    if (idEstanteria !== null) {
        const estanteria = await tx.estanterias.findFirst({
            where: { id: idEstanteria, estatus: 1 },
            select: { id: true },
        });
        if (!estanteria) {
            throw new ProductoServiceError(
                'Error: La estantería seleccionada no existe o está inactiva.',
                400
            );
        }
    }

    if (idCaja !== null) {
        const caja = await tx.cajas.findFirst({
            where: { id: idCaja, estatus: 1 },
            select: { id: true },
        });
        if (!caja) {
            throw new ProductoServiceError(
                'Error: La caja seleccionada no existe o está inactiva.',
                400
            );
        }
    }

    if (idMarca !== null) {
        const marca = await tx.marca_proveedor.findUnique({
            where: { id: idMarca },
            select: { id: true },
        });
        if (!marca) {
            throw new ProductoServiceError('Error: La marca seleccionada no existe.', 400);
        }
    }
}

export class ProductoService {
    static async agregarProducto(p: Partial<Productos> & Record<string, unknown>) {
        const nombre = normalizarTextoOpcional(p.Nombre, 'Nombre', MAX_LONGITUD_NOMBRE);
        if (!nombre) {
            throw new ProductoServiceError('Error: El nombre del producto es obligatorio.', 400);
        }

        const descripcion = normalizarTextoOpcional(p.Descripcion, 'Descripcion');
        const extraDescripcion = normalizarTextoOpcional(p.ExtraDescripcion, 'ExtraDescripcion');
        const precio = parsearPrecioOpcional(p.Precio);
        const codigoNumeral = normalizarTextoOpcional(
            p.Codigo_numeral,
            'Codigo_numeral',
            MAX_LONGITUD_CODIGO_NUMERAL
        );
        const codigoJapon = normalizarTextoOpcional(
            p.Codigo_japon,
            'Codigo_japon',
            MAX_LONGITUD_CODIGO_JAPON
        );
        const idEstanteria = parsearEnteroOpcionalPositivo(p.id_estanteria, 'id_estanteria');
        const idCaja = parsearEnteroOpcionalPositivo(p.id_caja, 'id_caja');
        const idMarca = parsearEnteroOpcionalPositivo(p.id_marca, 'id_marca');
        const stock = parsearEnteroNoNegativo(p.Stock, 'stock', 0);
        const apartado = parsearEnteroNoNegativo(p.Apartado, 'apartado', 0);

        const productoCreado = await prisma.$transaction(async (tx) => {
            if (codigoJapon !== null) {
                const duplicado = await tx.productos.findFirst({
                    where: { Codigo_japon: codigoJapon },
                    select: { id: true },
                });
                if (duplicado) {
                    throw new ProductoServiceError(
                        'Error: Ya existe un producto registrado con este Código Japón.',
                        409
                    );
                }
            }

            await validarUbicacionesYMarca(tx, idEstanteria, idCaja, idMarca);

            return tx.productos.create({
                data: {
                    Nombre: nombre,
                    Descripcion: descripcion,
                    ExtraDescripcion: extraDescripcion,
                    Precio: precio,
                    Codigo_numeral: codigoNumeral,
                    Codigo_japon: codigoJapon,
                    id_estanteria: idEstanteria,
                    id_caja: idCaja,
                    Stock: stock,
                    Apartado: apartado,
                    Estatus: stock > 0 ? 1 : 2,
                    id_marca: idMarca,
                },
                select: {
                    id: true,
                    Estatus: true,
                },
            });
        }, TX_OPTIONS);

        return {
            id: productoCreado.id,
            Estatus: productoCreado.Estatus,
            mensaje: 'Producto registrado correctamente.',
        };
    }

    static async modificarProducto(id: number, p: Partial<Productos> & Record<string, unknown>) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ProductoServiceError('Error: ID de producto no válido.', 400);
        }

        const stockEntrada: unknown = p.Stock;
        if (stockEntrada === undefined || stockEntrada === null || stockEntrada === '') {
            throw new ProductoServiceError('Error: El stock no puede ser negativo.', 400);
        }

        const stock = parsearEnteroNoNegativo(stockEntrada, 'stock', 0);
        const nombre = normalizarTextoOpcional(p.Nombre, 'Nombre', MAX_LONGITUD_NOMBRE);
        if (!nombre) {
            throw new ProductoServiceError('Error: El nombre del producto es obligatorio.', 400);
        }

        const descripcion = normalizarTextoOpcional(p.Descripcion, 'Descripcion');
        const extraDescripcion = normalizarTextoOpcional(p.ExtraDescripcion, 'ExtraDescripcion');
        const precio = parsearPrecioOpcional(p.Precio);
        const codigoNumeral = normalizarTextoOpcional(
            p.Codigo_numeral,
            'Codigo_numeral',
            MAX_LONGITUD_CODIGO_NUMERAL
        );
        const codigoJapon = normalizarTextoOpcional(
            p.Codigo_japon,
            'Codigo_japon',
            MAX_LONGITUD_CODIGO_JAPON
        );
        const idEstanteria = parsearEnteroOpcionalPositivo(p.id_estanteria, 'id_estanteria');
        const idCaja = parsearEnteroOpcionalPositivo(p.id_caja, 'id_caja');
        const idMarca = parsearEnteroOpcionalPositivo(p.id_marca, 'id_marca');

        return prisma.$transaction(async (tx) => {
            const filasProducto = await tx.$queryRaw<Array<{ id: number; Estatus: number | null }>>`
                SELECT id, Estatus
                FROM productos
                WHERE id = ${id}
                FOR UPDATE
            `;

            if (filasProducto.length === 0) {
                throw new ProductoServiceError('Error: El producto especificado no existe.', 404);
            }

            const estatusActual = filasProducto[0].Estatus;

            if (codigoJapon !== null) {
                const duplicado = await tx.productos.findFirst({
                    where: {
                        Codigo_japon: codigoJapon,
                        id: { not: id },
                    },
                    select: { id: true },
                });
                if (duplicado) {
                    throw new ProductoServiceError(
                        'Error: Ya existe otro producto con este Código Japón.',
                        409
                    );
                }
            }

            await validarUbicacionesYMarca(tx, idEstanteria, idCaja, idMarca);

            const reservasActivas = await tx.reservas_stock.findMany({
                where: {
                    id_producto: id,
                    estatus: reservas_stock_estatus.activa,
                },
                select: {
                    id_pedido: true,
                    cantidad_reservada: true,
                },
            });

            let apartadoLibre = 0;
            let apartadoComprometido = 0;
            for (const reserva of reservasActivas) {
                if (reserva.id_pedido === null) {
                    apartadoLibre += reserva.cantidad_reservada;
                } else {
                    apartadoComprometido += reserva.cantidad_reservada;
                }
            }

            const totalApartado = apartadoLibre + apartadoComprometido;
            const existenciaTotal = stock + totalApartado;
            const nuevoEstatus = estatusActual === 0 ? 0 : existenciaTotal > 0 ? 1 : 2;

            await tx.productos.update({
                where: { id },
                data: {
                    Nombre: nombre,
                    Descripcion: descripcion,
                    ExtraDescripcion: extraDescripcion,
                    Precio: precio,
                    Codigo_numeral: codigoNumeral,
                    Codigo_japon: codigoJapon,
                    id_estanteria: idEstanteria,
                    id_caja: idCaja,
                    Stock: stock,
                    Apartado: totalApartado,
                    Estatus: nuevoEstatus,
                    id_marca: idMarca,
                },
            });

            return {
                mensaje: 'Producto actualizado correctamente.',
                ApartadoLibre: apartadoLibre,
                ApartadoComprometido: apartadoComprometido,
                Apartado: totalApartado,
                ExistenciaTotal: existenciaTotal,
                Estatus: nuevoEstatus,
            };
        }, TX_OPTIONS);
    }

    static async obtenerProductos(pagina: number = 1, limite: number = 6) {
        const paginaSegura = pagina >= 1 ? pagina : 1;
        const limiteSeguro = Math.min(Math.max(limite, 1), 100);
        const skip = (paginaSegura - 1) * limiteSeguro;

        const [registros, total] = await prisma.$transaction([
            prisma.productos.findMany({
                include: productoInclude,
                orderBy: { id: 'desc' },
                take: limiteSeguro,
                skip,
            }),
            prisma.productos.count(),
        ]);

        return {
            productos: registros.map(mapearProductoVista),
            total,
            paginas: Math.ceil(total / limiteSeguro),
            paginaActual: paginaSegura,
        };
    }

    static async obtenerProductoPorId(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ProductoServiceError('Error: ID de producto no válido.', 400);
        }

        const [registro, reservasActivas] = await prisma.$transaction([
            prisma.productos.findUnique({
                where: { id },
                include: productoInclude,
            }),
            prisma.reservas_stock.findMany({
                where: {
                    id_producto: id,
                    estatus: reservas_stock_estatus.activa,
                },
                select: {
                    id_pedido: true,
                    cantidad_reservada: true,
                },
            }),
        ]);

        if (!registro) {
            return null;
        }

        let asignado = 0;
        let noAsignado = 0;
        for (const reserva of reservasActivas) {
            if (reserva.id_pedido !== null) {
                asignado += reserva.cantidad_reservada;
            } else {
                noAsignado += reserva.cantidad_reservada;
            }
        }

        const totalApartado = asignado + noAsignado;

        return {
            ...mapearProductoVista(registro),
            Apartado: totalApartado,
            ApartadoComprometido: asignado,
            ApartadoLibre: noAsignado,
        };
    }

    static async eliminarProducto(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ProductoServiceError('Error: ID del producto no válido.', 400);
        }

        await prisma.$transaction(async (tx) => {
            const filasProducto = await tx.$queryRaw<Array<{ id: number }>>`
                SELECT id
                FROM productos
                WHERE id = ${id}
                FOR UPDATE
            `;

            if (filasProducto.length === 0) {
                throw new ProductoServiceError('Error: El producto no existe.', 404);
            }

            await tx.reservas_stock.updateMany({
                where: {
                    id_producto: id,
                    estatus: reservas_stock_estatus.activa,
                },
                data: {
                    estatus: reservas_stock_estatus.liberada,
                    motivo_liberacion: 'Baja lógica del producto',
                },
            });

            await tx.productos.update({
                where: { id },
                data: {
                    Estatus: 0,
                    Stock: 0,
                    Apartado: 0,
                },
            });
        }, TX_OPTIONS);

        return [[{ mensaje: 'Producto dado de baja y existencias liberadas correctamente.' }]];
    }

    static async buscaryfiltrarProducto(
        busqueda: string | null,
        estatus: number | null,
        marca: number | null,
        pagina: number = 1,
        limite: number = 7
    ) {
        const paginaSegura = pagina >= 1 ? pagina : 1;
        const limiteSeguro = Math.min(Math.max(limite, 1), 100);
        const skip = (paginaSegura - 1) * limiteSeguro;

        const textoBusqueda = busqueda ? busqueda.trim() : '';
        const condicionesAnd: Prisma.productosWhereInput[] = [];

        if (textoBusqueda.length > 0) {
            condicionesAnd.push({
                OR: [
                    { Nombre: { contains: textoBusqueda } },
                    { Codigo_numeral: { contains: textoBusqueda } },
                    { Codigo_japon: { contains: textoBusqueda } },
                ],
            });
        }

        if (estatus !== null && !Number.isNaN(estatus)) {
            condicionesAnd.push({ Estatus: estatus });
        }

        if (marca !== null && !Number.isNaN(marca)) {
            condicionesAnd.push({ id_marca: marca });
        }

        const where: Prisma.productosWhereInput =
            condicionesAnd.length > 0 ? { AND: condicionesAnd } : {};

        const [registros, total] = await prisma.$transaction([
            prisma.productos.findMany({
                where,
                include: productoInclude,
                orderBy: { id: 'desc' },
                take: limiteSeguro,
                skip,
            }),
            prisma.productos.count({ where }),
        ]);

        return {
            productos: registros.map(mapearProductoVista),
            total,
            paginas: Math.ceil(total / limiteSeguro),
            paginaActual: paginaSegura,
        };
    }

    static async activarProducto(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new ProductoServiceError('Error: ID del producto no válido.', 400);
        }

        await prisma.$transaction(async (tx) => {
            const producto = await tx.productos.findUnique({
                where: { id },
                select: { id: true },
            });

            if (!producto) {
                throw new ProductoServiceError('Error: El producto no existe.', 404);
            }

            await tx.productos.update({
                where: { id },
                data: { Estatus: 1 },
            });
        }, TX_OPTIONS);

        return {
            affectedRows: 1,
            mensaje: 'Producto activado correctamente.',
        };
    }

    static async countProductosStock() {
        const totalStock = await prisma.productos.count({
            where: { Estatus: 1 },
        });

        return { total_stock: totalStock };
    }

    static async buscarProductoPorCodigo(termino: string) {
        const terminoLimpio = termino.trim();
        if (terminoLimpio.length === 0) {
            return [];
        }

        const registros = await prisma.productos.findMany({
            where: {
                Estatus: { in: [1, 2] },
                OR: [
                    { Nombre: { contains: terminoLimpio } },
                    { Codigo_numeral: { contains: terminoLimpio } },
                    { Codigo_japon: { contains: terminoLimpio } },
                ],
            },
            include: {
                marca_proveedor: {
                    select: { Nombre: true },
                },
                estanterias: {
                    select: { codigo: true },
                },
                reservas_stock: {
                    where: { estatus: reservas_stock_estatus.activa },
                    select: { cantidad_reservada: true },
                },
            },
        });

        const prefijoLower = terminoLimpio.toLowerCase();

        registros.sort((a, b) => {
            const nombreA = a.Nombre ?? '';
            const nombreB = b.Nombre ?? '';
            const aInicia = nombreA.toLowerCase().startsWith(prefijoLower) ? 1 : 2;
            const bInicia = nombreB.toLowerCase().startsWith(prefijoLower) ? 1 : 2;

            if (aInicia !== bInicia) {
                return aInicia - bInicia;
            }
            return nombreA.localeCompare(nombreB, 'es');
        });

        return registros.slice(0, 10).map((registro) => {
            const apartadoActivo = registro.reservas_stock.reduce(
                (acumulado, item) => acumulado + item.cantidad_reservada,
                0
            );

            return {
                id: registro.id,
                Nombre: registro.Nombre,
                Descripcion: registro.Descripcion,
                Codigo_numeral: registro.Codigo_numeral,
                Codigo_japon: registro.Codigo_japon,
                Stock: registro.Stock ?? 0,
                Apartado: apartadoActivo,
                Estatus: registro.Estatus,
                Estanteria: registro.estanterias?.codigo ?? registro.Estanteria ?? null,
                Marca: registro.marca_proveedor?.Nombre ?? null,
            };
        });
    }

    static async registrarEntradaProducto(
        codigo: string,
        cantidad: number,
        destino: 'Pedido' | 'Almacen',
        id_asesor: number,
        requestId: string
    ) {
        const codigoLimpio = codigo.trim();
        const requestIdLimpio = requestId.trim();

        if (!requestIdLimpio || requestIdLimpio.length !== 36) {
            throw new ProductoServiceError(
                'Error: El identificador único de la operación no es válido.',
                400
            );
        }

        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            throw new ProductoServiceError('Error: La cantidad debe ser mayor a 0.', 400);
        }

        if (!codigoLimpio || codigoLimpio.length > MAX_LONGITUD_CODIGO_JAPON) {
            throw new ProductoServiceError('Error: El código del producto no es válido.', 400);
        }

        if (!Number.isInteger(id_asesor) || id_asesor <= 0) {
            throw new ProductoServiceError('Error: El asesor responsable es obligatorio.', 400);
        }

        const destinoEnum =
            destino === 'Pedido' ? movimientos_destino.Pedido : movimientos_destino.Almacen;

        try {
            const mensaje = await prisma.$transaction(async (tx) => {
                const movimientoExistente = await tx.movimientos.findUnique({
                    where: { request_id: requestIdLimpio },
                    select: { id: true },
                });

                if (movimientoExistente) {
                    return 'Éxito: Esta entrada ya había sido registrada anteriormente.';
                }

                const asesor = await tx.asesores.findUnique({
                    where: { id: id_asesor },
                    select: { id: true },
                });

                if (!asesor) {
                    throw new ProductoServiceError('Error: El asesor especificado no existe.', 404);
                }

                const productoEncontrado = await tx.productos.findFirst({
                    where: {
                        OR: [
                            { Codigo_numeral: codigoLimpio },
                            { Codigo_japon: codigoLimpio },
                        ],
                    },
                    select: { id: true },
                });

                if (!productoEncontrado) {
                    throw new ProductoServiceError(
                        'Error: No se encontró ningún producto con ese código',
                        404
                    );
                }

                const filasBloqueadas = await tx.$queryRaw<
                    Array<{ id: number; Stock: number | null; Estatus: number | null }>
                >`
                    SELECT id, Stock, Estatus
                    FROM productos
                    WHERE id = ${productoEncontrado.id}
                    FOR UPDATE
                `;

                if (filasBloqueadas.length === 0) {
                    throw new ProductoServiceError(
                        'Error: No se encontró ningún producto con ese código',
                        404
                    );
                }

                const producto = filasBloqueadas[0];

                await tx.movimientos.create({
                    data: {
                        id_producto: producto.id,
                        id_asesor,
                        tipo_movimiento: movimientos_tipo_movimiento.Entrada,
                        fecha: new Date(),
                        cantidad,
                        destino: destinoEnum,
                        request_id: requestIdLimpio,
                    },
                });

                if (destinoEnum === movimientos_destino.Pedido) {
                    // El trigger trg_reserva_after_insert recalcula productos.Apartado automáticamente.
                    await tx.reservas_stock.create({
                        data: {
                            id_pedido: null,
                            id_detalle_pedido: null,
                            id_producto: producto.id,
                            cantidad_reservada: cantidad,
                            estatus: reservas_stock_estatus.activa,
                        },
                    });

                    return 'Éxito: Entrada registrada y enviada a la Bolsa de Apartados';
                }

                const nuevoStock = (producto.Stock ?? 0) + cantidad;
                const nuevoEstatus =
                    producto.Estatus === 2 && cantidad > 0 ? 1 : producto.Estatus;

                await tx.productos.update({
                    where: { id: producto.id },
                    data: {
                        Stock: nuevoStock,
                        Estatus: nuevoEstatus,
                    },
                });

                return 'Éxito: Entrada registrada y existencias en Stock Libre actualizadas';
            }, TX_OPTIONS);

            return [[{ mensaje }]];
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002' &&
                String(error.meta?.target || '').includes('request_id')
            ) {
                return [[{ mensaje: 'Éxito: Esta entrada ya había sido registrada anteriormente.' }]];
            }
            throw error;
        }
    }

    static async obtenerEstanterias() {
        const registros = await prisma.estanterias.findMany({
            where: { estatus: 1 },
            select: {
                id: true,
                codigo: true,
                descripcion: true,
            },
        });

        registros.sort((a, b) => compararCodigoEstanteria(a.codigo, b.codigo));
        return registros;
    }

    static async obtenerCajas() {
        return prisma.cajas.findMany({
            where: { estatus: 1 },
            select: {
                id: true,
                codigo: true,
                descripcion: true,
            },
            orderBy: { codigo: 'asc' },
        });
    }

    static async agregarEstanteria(codigo: string, descripcion: string | null): Promise<string> {
        const codigoLimpio = codigo.trim();
        if (!codigoLimpio) {
            throw new ProductoServiceError('Error: Debes ingresar el código de la estantería.', 400);
        }
        if (codigoLimpio.length > MAX_LONGITUD_CODIGO_UBICACION) {
            throw new ProductoServiceError(
                'El código de la estantería no puede superar los 20 caracteres.',
                400
            );
        }

        const descripcionLimpia = normalizarTextoOpcional(
            descripcion,
            'descripcion',
            MAX_LONGITUD_DESCRIPCION_UBICACION
        );

        return prisma.$transaction(async (tx) => {
            const existente = await tx.estanterias.findUnique({
                where: { codigo: codigoLimpio },
                select: { id: true, estatus: true, descripcion: true },
            });

            if (existente) {
                if (existente.estatus === 1) {
                    throw new ProductoServiceError(
                        'Error: La estantería ya se encuentra registrada y activa.',
                        409
                    );
                }

                await tx.estanterias.update({
                    where: { id: existente.id },
                    data: {
                        estatus: 1,
                        descripcion: descripcionLimpia ?? existente.descripcion,
                    },
                });

                return 'Estantería reactivada correctamente.';
            }

            await tx.estanterias.create({
                data: {
                    codigo: codigoLimpio,
                    descripcion: descripcionLimpia,
                    estatus: 1,
                },
            });

            return 'Estantería registrada correctamente.';
        }, TX_OPTIONS);
    }

    static async desactivarEstanteria(idEstanteria: number): Promise<string> {
        if (!Number.isInteger(idEstanteria) || idEstanteria <= 0) {
            throw new ProductoServiceError('El ID de la estantería no es válido.', 400);
        }

        return prisma.$transaction(async (tx) => {
            const existente = await tx.estanterias.findUnique({
                where: { id: idEstanteria },
                select: { id: true },
            });

            if (!existente) {
                throw new ProductoServiceError('Error: La estantería especificada no existe.', 404);
            }

            const productosAsociados = await tx.productos.count({
                where: { id_estanteria: idEstanteria },
            });

            await tx.estanterias.update({
                where: { id: idEstanteria },
                data: { estatus: 0 },
            });

            if (productosAsociados > 0) {
                return (
                    `Estantería desactivada correctamente. ` +
                    `Actualmente está asociada a ${productosAsociados} producto(s), ` +
                    `pero se conserva para mantener el historial.`
                );
            }

            return 'Estantería desactivada correctamente.';
        }, TX_OPTIONS);
    }

    static async agregarCaja(codigo: string, descripcion: string | null): Promise<string> {
        const codigoLimpio = codigo.trim().toUpperCase();
        if (!codigoLimpio) {
            throw new ProductoServiceError('Error: Debes ingresar el código de la caja.', 400);
        }
        if (codigoLimpio.length > MAX_LONGITUD_CODIGO_UBICACION) {
            throw new ProductoServiceError(
                'El código de la caja no puede superar los 20 caracteres.',
                400
            );
        }

        const descripcionLimpia = normalizarTextoOpcional(
            descripcion,
            'descripcion',
            MAX_LONGITUD_DESCRIPCION_UBICACION
        );

        return prisma.$transaction(async (tx) => {
            const existente = await tx.cajas.findUnique({
                where: { codigo: codigoLimpio },
                select: { id: true, estatus: true, descripcion: true },
            });

            if (existente) {
                if (existente.estatus === 1) {
                    throw new ProductoServiceError(
                        'Error: La caja ya se encuentra registrada y activa.',
                        409
                    );
                }

                await tx.cajas.update({
                    where: { id: existente.id },
                    data: {
                        estatus: 1,
                        descripcion: descripcionLimpia ?? existente.descripcion,
                    },
                });

                return 'Caja reactivada correctamente.';
            }

            await tx.cajas.create({
                data: {
                    codigo: codigoLimpio,
                    descripcion: descripcionLimpia,
                    estatus: 1,
                },
            });

            return 'Caja registrada correctamente.';
        }, TX_OPTIONS);
    }

    static async desactivarCaja(idCaja: number): Promise<string> {
        if (!Number.isInteger(idCaja) || idCaja <= 0) {
            throw new ProductoServiceError('El ID de la caja no es válido.', 400);
        }

        return prisma.$transaction(async (tx) => {
            const existente = await tx.cajas.findUnique({
                where: { id: idCaja },
                select: { id: true },
            });

            if (!existente) {
                throw new ProductoServiceError('Error: La caja especificada no existe.', 404);
            }

            const productosAsociados = await tx.productos.count({
                where: { id_caja: idCaja },
            });

            await tx.cajas.update({
                where: { id: idCaja },
                data: { estatus: 0 },
            });

            if (productosAsociados > 0) {
                return (
                    `Caja desactivada correctamente. ` +
                    `Actualmente está asociada a ${productosAsociados} producto(s), ` +
                    `pero se conserva para mantener el historial.`
                );
            }

            return 'Caja desactivada correctamente.';
        }, TX_OPTIONS);
    }

    static async consultarUbicaciones(
        tipo: string,
        estatus: string,
        pagina: number,
        limite: number
    ) {
        if (tipo !== 'estanteria' && tipo !== 'caja') {
            throw new ProductoServiceError('Error: Tipo de ubicación no válido.', 400);
        }

        if (estatus !== 'todos' && estatus !== 'activos' && estatus !== 'inactivos') {
            throw new ProductoServiceError('Error: Filtro de estatus no válido.', 400);
        }

        const paginaSegura = pagina >= 1 ? pagina : 1;
        const limiteSeguro = Math.min(Math.max(limite, 1), 50);
        const offset = (paginaSegura - 1) * limiteSeguro;

        const filtroEstatus =
            estatus === 'activos' ? { estatus: 1 } : estatus === 'inactivos' ? { estatus: 0 } : {};

        if (tipo === 'estanteria') {
            const registros = await prisma.estanterias.findMany({
                where: filtroEstatus,
                select: {
                    id: true,
                    codigo: true,
                    descripcion: true,
                    estatus: true,
                    fecha_registro: true,
                },
            });

            registros.sort((a, b) => compararCodigoEstanteria(a.codigo, b.codigo));

            const total = registros.length;
            const totalPaginas = Math.ceil(total / limiteSeguro);
            const paginados = registros.slice(offset, offset + limiteSeguro).map((item) => ({
                ...item,
                tipo: 'estanteria' as const,
            }));

            return {
                ubicaciones: paginados,
                paginacion: {
                    total,
                    pagina: paginaSegura,
                    limite: limiteSeguro,
                    total_paginas: totalPaginas,
                },
            };
        }

        const [registros, total] = await prisma.$transaction([
            prisma.cajas.findMany({
                where: filtroEstatus,
                select: {
                    id: true,
                    codigo: true,
                    descripcion: true,
                    estatus: true,
                    fecha_registro: true,
                },
                orderBy: { codigo: 'asc' },
                take: limiteSeguro,
                skip: offset,
            }),
            prisma.cajas.count({ where: filtroEstatus }),
        ]);

        const totalPaginas = Math.ceil(total / limiteSeguro);

        return {
            ubicaciones: registros.map((item) => ({
                ...item,
                tipo: 'caja' as const,
            })),
            paginacion: {
                total,
                pagina: paginaSegura,
                limite: limiteSeguro,
                total_paginas: totalPaginas,
            },
        };
    }
}
