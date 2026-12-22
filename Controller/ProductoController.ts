import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { ProductoServiceError } from '../Model/Productos';
import { ProductoService } from '../Service/Productos';

function responderError(res: Response, statusCode: number, mensaje: string) {
    return res.status(statusCode).json({ error: mensaje, mensaje });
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

function manejarErrorProducto(
    res: Response,
    error: unknown,
    contextoLog: string,
    mensajeInterno: string
) {
    if (error instanceof ProductoServiceError) {
        return responderError(res, error.statusCode, error.message);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
            const target = String(error.meta?.target || '');
            if (target.includes('Codigo_japon') || target.includes('uk_codigo_japon')) {
                return responderError(
                    res,
                    409,
                    'Error: Ya existe un producto registrado con este Código Japón.'
                );
            }
            if (target.includes('uk_estanterias_codigo')) {
                return responderError(
                    res,
                    409,
                    'Error: La estantería ya se encuentra registrada.'
                );
            }
            if (target.includes('uk_cajas_codigo')) {
                return responderError(res, 409, 'Error: La caja ya se encuentra registrada.');
            }
            return responderError(res, 409, 'Error: El registro ya existe en la base de datos.');
        }

        if (error.code === 'P2025') {
            return responderError(res, 404, 'Error: El registro especificado no existe.');
        }

        if (error.code === 'P2003') {
            return responderError(
                res,
                400,
                'Error: Referencia inválida (marca, estantería o caja no encontrada).'
            );
        }

        if (error.code === 'P2000') {
            return responderError(
                res,
                400,
                'Error: Uno de los campos excede la longitud máxima permitida.'
            );
        }
    }

    console.error(`${contextoLog}:`, error);
    return responderError(res, 500, mensajeInterno);
}

export class ProductoController {
    static async getProductos(req: Request, res: Response) {
        try {
            const pagina = parseInt(req.query.pagina as string, 10) || 1;
            const limite = parseInt(req.query.limite as string, 10) || 7;
            const result = await ProductoService.obtenerProductos(pagina, limite);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al obtener productos',
                'Error interno del servidor'
            );
        }
    }

    static async getProductoPorId(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'ID de producto inválido.');
            }

            const result = await ProductoService.obtenerProductoPorId(id);
            if (!result) {
                return responderError(res, 404, 'Producto no encontrado');
            }

            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al obtener producto por ID',
                'Error interno del servidor'
            );
        }
    }

    static async agregarProducto(req: Request, res: Response) {
        try {
            const result = await ProductoService.agregarProducto(req.body ?? {});
            return res.status(201).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al agregar producto',
                'Error interno del servidor'
            );
        }
    }

    static async actualizarProducto(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'Error: ID de producto no válido.');
            }

            const result = await ProductoService.modificarProducto(id, req.body ?? {});
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al actualizar producto',
                'Error interno del servidor'
            );
        }
    }

    static async eliminarProducto(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'Error: ID del producto no válido.');
            }

            const result = await ProductoService.eliminarProducto(id);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al eliminar producto',
                'Error interno del servidor'
            );
        }
    }

    static async activarProducto(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'Error: ID del producto no válido.');
            }

            const result = await ProductoService.activarProducto(id);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al activar producto',
                'Error interno del servidor'
            );
        }
    }

    static async buscaryfiltrarProductos(req: Request, res: Response) {
        try {
            const busqueda = (req.query.busqueda as string) || null;
            const estatus =
                req.query.estatus !== undefined && req.query.estatus !== ''
                    ? parseInt(req.query.estatus as string, 10)
                    : null;
            const marca =
                req.query.marca !== undefined && req.query.marca !== ''
                    ? parseInt(req.query.marca as string, 10)
                    : null;
            const pagina = parseInt(req.query.pagina as string, 10) || 1;
            const limite = parseInt(req.query.limite as string, 10) || 9;

            const result = await ProductoService.buscaryfiltrarProducto(
                busqueda,
                estatus !== null && Number.isNaN(estatus) ? null : estatus,
                marca !== null && Number.isNaN(marca) ? null : marca,
                pagina,
                limite
            );

            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al buscar productos',
                'Error interno del servidor'
            );
        }
    }

    static async contarProductos(req: Request, res: Response) {
        try {
            const result = await ProductoService.countProductosStock();
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al contar productos',
                'Error interno del servidor'
            );
        }
    }

    static async buscarProductoPorCodigo(req: Request, res: Response) {
        try {
            const termino = ((req.query.termino as string) || '').trim();
            if (termino.length < 2) {
                return res.status(200).json([]);
            }

            const result = await ProductoService.buscarProductoPorCodigo(termino);
            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al buscar producto por código',
                'Error interno del servidor'
            );
        }
    }

    static async registrarEntradaProducto(req: Request, res: Response) {
        try {
            const { codigo, cantidad, destino, id_asesor, requestId } = req.body ?? {};
            const cantidadNum = Number(cantidad);

            if (!codigo || typeof codigo !== 'string' || !Number.isInteger(cantidadNum) || cantidadNum <= 0 || !destino) {
                return responderError(
                    res,
                    400,
                    'Código, cantidad (mayor a 0) y destino son obligatorios'
                );
            }

            if (!requestId || typeof requestId !== 'string' || requestId.trim().length !== 36) {
                return responderError(
                    res,
                    400,
                    'El identificador único de la operación no es válido'
                );
            }

            const idAsesorNum = Number(id_asesor);
            if (!Number.isInteger(idAsesorNum) || idAsesorNum <= 0) {
                return responderError(res, 400, 'El asesor responsable es obligatorio');
            }

            const destinoNormalizado: 'Pedido' | 'Almacen' =
                String(destino).toLowerCase() === 'pedido' ? 'Pedido' : 'Almacen';

            const result = await ProductoService.registrarEntradaProducto(
                codigo,
                cantidadNum,
                destinoNormalizado,
                idAsesorNum,
                requestId.trim()
            );

            return res.status(200).json(result);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al registrar entrada de producto',
                'Error interno del servidor'
            );
        }
    }

    static async obtenerEstanterias(req: Request, res: Response) {
        try {
            const estanterias = await ProductoService.obtenerEstanterias();
            return res.status(200).json({ estanterias });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al obtener estanterías',
                'Error interno del servidor al obtener las estanterías.'
            );
        }
    }

    static async obtenerCajas(req: Request, res: Response) {
        try {
            const cajas = await ProductoService.obtenerCajas();
            return res.status(200).json({ cajas });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al obtener cajas',
                'Error interno del servidor al obtener las cajas.'
            );
        }
    }

    static async agregarEstanteria(req: Request, res: Response) {
        try {
            const { codigo, descripcion = null } = req.body ?? {};

            if (typeof codigo !== 'string' || codigo.trim() === '') {
                return responderError(res, 400, 'Debes ingresar el código de la estantería.');
            }

            if (codigo.trim().length > 20) {
                return responderError(
                    res,
                    400,
                    'El código de la estantería no puede superar los 20 caracteres.'
                );
            }

            const mensaje = await ProductoService.agregarEstanteria(codigo, descripcion);
            return res.status(201).json({ mensaje });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al agregar estantería',
                'Error interno al registrar la estantería.'
            );
        }
    }

    static async desactivarEstanteria(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'El ID de la estantería no es válido.');
            }

            const mensaje = await ProductoService.desactivarEstanteria(id);
            return res.status(200).json({ mensaje });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al desactivar estantería',
                'Error interno al desactivar la estantería.'
            );
        }
    }

    static async agregarCaja(req: Request, res: Response) {
        try {
            const { codigo, descripcion = null } = req.body ?? {};

            if (typeof codigo !== 'string' || codigo.trim() === '') {
                return responderError(res, 400, 'Debes ingresar el código de la caja.');
            }

            if (codigo.trim().length > 20) {
                return responderError(
                    res,
                    400,
                    'El código de la caja no puede superar los 20 caracteres.'
                );
            }

            const mensaje = await ProductoService.agregarCaja(codigo, descripcion);
            return res.status(201).json({ mensaje });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al agregar caja',
                'Error interno al registrar la caja.'
            );
        }
    }

    static async desactivarCaja(req: Request, res: Response) {
        try {
            const id = parsearIdPositivo(req.params.id);
            if (id === null) {
                return responderError(res, 400, 'El ID de la caja no es válido.');
            }

            const mensaje = await ProductoService.desactivarCaja(id);
            return res.status(200).json({ mensaje });
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al desactivar caja',
                'Error interno al desactivar la caja.'
            );
        }
    }

    static async consultarUbicaciones(req: Request, res: Response) {
        try {
            const tipo = String(req.query.tipo || 'estanteria');
            const estatus = String(req.query.estatus || 'todos');
            const pagina = Number(req.query.pagina || 1);
            const limite = Number(req.query.limite || 9);

            if (tipo !== 'estanteria' && tipo !== 'caja') {
                return responderError(res, 400, 'El tipo debe ser estanteria o caja.');
            }

            if (estatus !== 'todos' && estatus !== 'activos' && estatus !== 'inactivos') {
                return responderError(
                    res,
                    400,
                    'El estatus debe ser todos, activos o inactivos.'
                );
            }

            if (!Number.isInteger(pagina) || pagina <= 0) {
                return responderError(res, 400, 'La página no es válida.');
            }

            if (!Number.isInteger(limite) || limite <= 0 || limite > 50) {
                return responderError(res, 400, 'El límite no es válido.');
            }

            const resultado = await ProductoService.consultarUbicaciones(
                tipo,
                estatus,
                pagina,
                limite
            );

            return res.status(200).json(resultado);
        } catch (error) {
            return manejarErrorProducto(
                res,
                error,
                'Error al consultar ubicaciones',
                'Error interno al consultar ubicaciones.'
            );
        }
    }
}
