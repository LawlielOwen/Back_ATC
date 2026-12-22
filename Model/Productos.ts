export interface Productos {
  id: number;
  Nombre: string;
  Descripcion: string | null;
  ExtraDescripcion: string | null;
  Precio: number | null;

  Codigo_numeral: string | null;
  Codigo_japon: string | null;

  id_estanteria: number | null;
  Estanteria: string | null;

  id_caja: number | null;
  Caja: string | null;

  Stock: number | null;
  Apartado: number | null;
  Estatus: number | null;

  id_marca: number | null;
  Marca: string | null;
}

export class ProductoServiceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = 'ProductoServiceError';
    this.statusCode = statusCode;
  }
}
