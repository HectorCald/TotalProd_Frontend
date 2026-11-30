import apiClient, { getSucuId, getPersonalId } from '../config/apiClient';

class gastosService {

  static async _request(endpoint, options = {}, config = {}) {
    const {
      requireSucuId = false,
      requireEmpresaId = true,
      returnErrorObject = false,
      throwOnError = false,
      defaultData = undefined
    } = config;

    try {
      if (requireSucuId) {
        const sucuId = getSucuId();
        if (!sucuId) {
          return {
            success: false,
            message: 'No hay sucursal seleccionada',
            ...(defaultData !== undefined ? { data: defaultData } : {})
          };
        }
      }

      const response = await apiClient.request(endpoint, options, requireSucuId, requireEmpresaId);
      const data = await response.json();

      if (!response.ok) {
        const error = new Error(data.message || 'Error en la petición');
        error.status = response.status;
        error.code = data.code;
        error.currentPlan = data.currentPlan;
        error.requiredModule = data.requiredModule;
        throw error;
      }

      return data;
    } catch (error) {
      if (throwOnError) {
        throw error;
      }
      
      if (returnErrorObject) {
        return {
          success: false,
          message: error.message || 'Error de conexión con el servidor',
          ...(defaultData !== undefined ? { data: defaultData } : {})
        };
      }
      
      return null;
    }
  }

  // Obtener gastos sin límite (para reportes, balance y exportación)
  static async getAllSinLimite(sucuIdParam = null, filtroFecha = null, search = '', metodoPago = null, proveedor = null, ordenamiento = 'fecha_desc') {
    let sucuId = sucuIdParam;
    let fecha = filtroFecha;

    if (sucuIdParam && typeof sucuIdParam === 'object' && !filtroFecha) {
      fecha = sucuIdParam;
      sucuId = null;
    }

    const params = new URLSearchParams();
    if (sucuId) params.append('sucu_id', sucuId);
    if (search && search.trim()) params.append('search', search.trim());
    if (metodoPago) params.append('metodo_pago', metodoPago);
    if (proveedor) params.append('proveedor_id', proveedor);
    if (ordenamiento) params.append('ordenamiento', ordenamiento);
    if (fecha) {
      const inicio = fecha.fechaStrInicio || fecha.inicio || fecha.fecha_inicio;
      const fin = fecha.fechaStrFin || fecha.fin || fecha.fecha_fin;
      if (inicio) params.append('fecha_inicio', String(inicio).split('T')[0]);
      if (fin) params.append('fecha_fin', String(fin).split('T')[0]);
    }
    params.append('_t', Date.now().toString());

    return gastosService._request(`/gastos/sin-limite?${params}`, { method: 'GET' }, {
      requireSucuId: !sucuId,
      returnErrorObject: true
    });
  }

  // Obtener todos los gastos con paginación y filtros
  static async getAll(page = 1, limit = 30, search = '', metodoPago = null, proveedor = null, ordenamiento = 'fecha_desc', sucuIdParam = null, filtroFecha = null) {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ordenamiento: ordenamiento
    });
    
    if (sucuIdParam) {
      params.append('sucu_id', sucuIdParam);
    }

    if (search) {
      params.append('search', search);
    }
    if (metodoPago) {
      params.append('metodo_pago', metodoPago);
    }
    if (proveedor) {
      params.append('proveedor_id', proveedor);
    }
    if (filtroFecha) {
      const inicio = filtroFecha.fechaStrInicio || filtroFecha.inicio;
      const fin = filtroFecha.fechaStrFin || filtroFecha.fin;
      if (inicio) params.append('fecha_inicio', String(inicio).split('T')[0]);
      if (fin) params.append('fecha_fin', String(fin).split('T')[0]);
    }

    return gastosService._request(`/gastos?${params}`, { method: 'GET' }, {
      requireSucuId: !sucuIdParam,
      throwOnError: true
    });
  }

  // Crear un nuevo gasto
  static async create(gastoData) {
    const personalId = getPersonalId();
    
    const bodyObj = {
      ...gastoData,
      personal_id: personalId
    };

    return gastosService._request('/gastos', {
      method: 'POST',
      body: JSON.stringify(bodyObj)
    }, {
      requireSucuId: true,
      returnErrorObject: true
    });
  }

  // Actualizar un gasto
  static async update(id, updateData) {
    return gastosService._request(`/gastos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updateData)
    }, {
      requireSucuId: false,
      returnErrorObject: true
    });
  }

  // Eliminar un gasto
  static async delete(id) {
    return gastosService._request(`/gastos/${id}`, {
      method: 'DELETE'
    }, {
      requireSucuId: false,
      returnErrorObject: true
    });
  }

  // Obtener un gasto por ID
  static async getById(id) {
    return gastosService._request(`/gastos/${id}`, { method: 'GET' }, {
      requireEmpresaId: false,
      throwOnError: true
    });
  }

  // Obtener únicamente el total sumado de compras de un proveedor por su ID
  static async getTotalByProveedor(proveedorId) {
    if (!proveedorId) {
      return {
        success: false,
        message: 'ID del proveedor es requerido',
        data: { total_compras: 0 }
      };
    }

    return gastosService._request(`/gastos/proveedor/${proveedorId}/total`, { method: 'GET' }, {
      requireSucuId: false,
      requireEmpresaId: false,
      returnErrorObject: true,
      defaultData: { proveedor_id: proveedorId, total_compras: 0 }
    });
  }

  // Obtener las últimas compras de producto vinculadas a entradas de movimientos_acopio de un proveedor
  static async getUltimasComprasAcopioByProveedor(proveedorId, limit = 5) {
    if (!proveedorId) {
      return {
        success: false,
        message: 'ID del proveedor es requerido',
        data: []
      };
    }

    return gastosService._request(`/gastos/proveedor/${proveedorId}/ultimas-compras?limit=${limit}`, { method: 'GET' }, {
      requireSucuId: false,
      requireEmpresaId: false,
      returnErrorObject: true,
      defaultData: []
    });
  }

  // Obtener cantidad y suma total de gastos por mes del año actual
  static async getGastosAnuales(sucuIdParam = null) {
    const params = new URLSearchParams({ _t: Date.now().toString() });
    if (sucuIdParam) params.append('sucu_id', sucuIdParam);

    return gastosService._request(`/gastos/gastos-anuales?${params}`, { method: 'GET' }, {
      requireSucuId: !sucuIdParam,
      requireEmpresaId: false,
      returnErrorObject: true
    });
  }

  // Obtener solo totales de gastos (general y por método de pago) para Balance
  static async getResumenBalance(filtroFecha = null) {
    const params = new URLSearchParams();
    if (filtroFecha) {
      const inicio = filtroFecha.fechaStrInicio || filtroFecha.inicio || filtroFecha.fecha_inicio;
      const fin = filtroFecha.fechaStrFin || filtroFecha.fin || filtroFecha.fecha_fin;
      if (inicio) params.append('fecha_inicio', String(inicio).split('T')[0]);
      if (fin) params.append('fecha_fin', String(fin).split('T')[0]);
    }
    params.append('_t', Date.now().toString());

    return gastosService._request(`/gastos/resumen-balance?${params}`, { method: 'GET' }, {
      requireSucuId: true,
      requireEmpresaId: false,
      returnErrorObject: true
    });
  }

}

export default gastosService;