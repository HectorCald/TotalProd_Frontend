import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDebounce } from 'use-debounce';
import { useLayout } from '../../../context/LayoutContext';
import { useEmployee } from '../../../context/EmployeeContext';
import { SideConfigOptions } from '../../../constants/SideBarOptions';
import SideBar from '../../../components/essentials/SideBar';
import NavBar from '../../../components/essentials/NavBar';
import MenuSide from '../../../components/essentials/MenuSide';
import styles from '../../../modules/home/View.module.css';
import Tabla from '../../../components/common/information/Tabla';
import FetchDataProgressive from '../../../components/mixed/FetchDataProgressive';
import registrosProduccionDamabravaService from '../../../services/registrosProduccionDamabravaService';
import personalService from '../../../services/personalService';
import useFechaLiteral from '../../../hooks/useFechaLiteral';
import ViewInfo from './modals/ViewInfo';
import Formulario from './modals/Formulario';
import ModalExportarVerificacion from './modals/ModalExportarVerificacion';

const LiteralDateCell = ({ dateStr }) => {
  const literal = useFechaLiteral(dateStr);
  return <span>{literal || (dateStr ? new Date(dateStr).toLocaleDateString() : '')}</span>;
};

const Verificacion = () => {
  const { isLargeScreen } = useLayout();
  const { employee: employeeInfo } = useEmployee();
  const location = useLocation();
  const navigate = useNavigate();

  const canExport = useMemo(() => {
    const token = localStorage.getItem('token');
    let isEmployeeSession = false;
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        isEmployeeSession = JSON.parse(jsonPayload).type === 'employee';
      } catch (e) {
        isEmployeeSession = false;
      }
    }
    const isEmployee = isEmployeeSession || !!employeeInfo;
    if (!isEmployee) return true;
    if (!employeeInfo?.modules) return false;
    const exportOption = SideConfigOptions.find(opt => opt.id === 'exportar');
    if (!exportOption) return false;
    return employeeInfo.modules.some(m => {
      if (exportOption.key_submenu) {
        return m.modulos?.clave === exportOption.key && m.name === exportOption.key_submenu;
      }
      return m.modulos?.clave === exportOption.key;
    });
  }, [employeeInfo]);

  const currentService = registrosProduccionDamabravaService;
  const currentServiceName = 'registrosProduccionDamabravaService';

  const [registros, setRegistros] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  // Paginación y filtros
  const [page, setPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(false);
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState(null);
  const [filtroResponsable, setFiltroResponsable] = useState(null);
  const [filtroFecha, setFiltroFecha] = useState(null);

  // Modals state
  const [modalInfoOpen, setModalInfoOpen] = useState(false);
  const [registroSeleccionado, setRegistroSeleccionado] = useState(null);
  const [modalFormularioOpen, setModalFormularioOpen] = useState(false);
  const [modalExportarOpen, setModalExportarOpen] = useState(false);

  const [debouncedSearch] = useDebounce(search, 500);
  const [tablaFilters, setTablaFilters] = useState({});

  const handleFiltersChange = (filters) => {
    setTablaFilters(filters);

    const estado = filters.estado && filters.estado.length > 0 ? filters.estado[0] : null;
    setFiltroEstado(estado);

    const responsable = filters.responsable_id && filters.responsable_id.length > 0 ? { id: filters.responsable_id[0], tipo: 'personal' } : null;
    setFiltroResponsable(responsable);

    const range = filters.fecha || null;
    setFiltroFecha(range);
  };

  const dynamicFilters = useMemo(() => {
    return [
      {
        id: 'estado',
        title: 'Estado',
        singleSelect: true,
        options: [
          { label: 'Pendientes', value: 'pendiente' },
          { label: 'Verificados', value: 'verificado' },
          { label: 'Ingresados', value: 'Ingresado' }
        ]
      },
      {
        id: 'responsable_id',
        title: 'Responsables',
        singleSelect: true,
        fetchOptions: async () => {
          const res = await personalService.getAll();
          if (res && res.success && res.data) {
            return res.data.map(p => ({ 
              label: `${p.first_name || ''} ${p.last_name || ''}`.trim(), 
              value: String(p.id) 
            }));
          }
          return [];
        }
      },
      {
        id: 'fecha',
        title: 'Fecha',
        type: 'date'
      }
    ];
  }, []);

  useEffect(() => {
    setPage(1);
    setSearch('');
    setTablaFilters({});
    setFiltroEstado(null);
    setFiltroResponsable(null);
    setFiltroFecha(null);
  }, [location.pathname]);

  useEffect(() => {
    setRegistros([]);
    setIsLoading(true);
    setPage(1);
  }, [debouncedSearch, filtroEstado, filtroResponsable, filtroFecha]);

  const handleDataLoaded = useCallback((data) => {
    setRegistros(data);
    setError(null);
  }, []);

  const handleDataAccumulated = useCallback((newData) => {
    setRegistros(prev => {
      const existingIds = new Set(prev.map(d => d.id));
      const uniqueNewData = newData.filter(d => !existingIds.has(d.id));
      return [...prev, ...uniqueNewData];
    });
  }, []);

  const handleLoadingStart = useCallback(() => {
    if (page === 1) {
      if (registros.length === 0) {
        setIsLoading(true);
      }
    } else {
      setIsLoadingMore(true);
    }
  }, [page, registros.length]);

  const handleLoadingEnd = useCallback(() => {
    setIsLoading(false);
    setIsLoadingMore(false);
  }, []);

  const handleError = useCallback((err) => {
    setError(err);
  }, []);

  const handleLoadMore = useCallback(() => {
    if (hasMorePages && !isLoading && !isLoadingMore) {
      setPage(prev => prev + 1);
    }
  }, [hasMorePages, isLoading, isLoadingMore]);

  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    if (scrollHeight - scrollTop <= clientHeight + 100) {
      handleLoadMore();
    }
  };


  const columns = [
    {
      header: 'Producto',
      accessor: 'producto_nombre',
      style: { fontWeight: 600, color: '#333' },
      width: '20%',
      render: (row) => row.producto_almacen?.name || 'Sin producto'
    },
    {
      header: 'Responsable',
      accessor: 'responsable_nombre',
      width: '15%',
      render: (row) => row.user?.name || row.personal?.name || 'Usuario desconocido'
    },
    {
      header: 'Lote',
      accessor: 'lote',
      width: '8%',
      render: (row) => row.lote || '0'
    },
    {
      header: 'Proceso',
      accessor: 'proceso_texto',
      width: '10%',
      render: (row) => row.proceso === 'cernido' ? 'Cernido' : row.proceso === 'seleccionado' ? 'Seleccionado' : row.proceso === 'ninguno' ? 'Ninguno' : (row.proceso || '--')
    },
    {
      header: 'Cantidad',
      accessor: 'cantidad_texto',
      width: '10%',
      render: (row) => row.estado === 'verificado' || row.estado === 'Ingresado' ? `${row.cantidad_verificada || '0'} ud` : `${row.terminados || '0'} ud`
    },
    {
      header: 'Fecha',
      accessor: 'fecha',
      width: '15%',
      render: (row) => <LiteralDateCell dateStr={row.fecha} />
    },
    {
      header: 'Estado',
      accessor: 'estado_texto',
      hasStatusDot: true,
      statusType: (row) => row.estado === 'pendiente' ? 'error' : row.estado === 'verificado' ? 'success' : 'info',
      width: '12%'
    }
  ];

  const mappedRegistros = useMemo(() => {
    return registros.map(r => ({
      ...r,
      estado_texto: r.estado === 'pendiente' ? 'Pendiente' : r.estado === 'verificado' ? 'Verificado' : r.estado === 'Ingresado' ? 'Ingresado' : (r.estado || 'Desconocido')
    }));
  }, [registros]);

  return (
    <>
      <NavBar />
      <div className={styles.dashboardContainer}>
        {isLargeScreen && <SideBar />}
        <div className={styles.contentArea} onScroll={handleScroll}>
          <h1 className={styles.title}>Verificar Producción</h1>
          <Tabla
            data={mappedRegistros}
            columns={columns}
            isLoading={isLoading}
            isLoadingMore={isLoadingMore}
            buttonLabel="Nuevo registro"
            onButtonClick={() => setModalFormularioOpen(true)}
            buttonAlternativeIcon={canExport ? "export" : undefined}
            onButtonAlternativeClick={canExport ? () => setModalExportarOpen(true) : undefined}
            searchKeys={['producto_almacen.name']}
            sortKey={'producto_almacen.name'}
            onLoadMore={handleLoadMore}
            onRowClick={(registro) => {
              setRegistroSeleccionado(registro);
              setModalInfoOpen(true);
            }}
            remote={true}
            searchValue={search}
            onSearchChange={setSearch}
            externalFilters={tablaFilters}
            onFiltersChange={handleFiltersChange}
            filters={dynamicFilters}
          />
        </div>
      </div>
      
      <FetchDataProgressive
        service={currentService}
        serviceName={currentServiceName}
        method="getAll"
        methodParams={[
          filtroEstado,
          'fecha_desc',
          debouncedSearch,
          filtroResponsable,
          filtroFecha
        ]}
        isOpen={true}
        page={page}
        limit={30}
        onDataLoaded={handleDataLoaded}
        onDataAccumulated={handleDataAccumulated}
        onHasMorePagesChange={setHasMorePages}
        onLoadingStart={handleLoadingStart}
        onLoadingEnd={handleLoadingEnd}
        onError={handleError}
      />

      <ViewInfo
        isOpen={modalInfoOpen}
        onClose={() => setModalInfoOpen(false)}
        registro={registroSeleccionado}
        showActions={true}
        onEliminar={(id) => {
          setRegistros(prev => prev.filter(r => r.id !== id));
        }}
        onVerificar={(registroActualizado) => {
          setRegistroSeleccionado(registroActualizado);
          setRegistros(prev => prev.map(r => r.id === registroActualizado.id ? registroActualizado : r));
        }}
        onAnular={(registroActualizado) => {
          setRegistroSeleccionado(registroActualizado);
          setRegistros(prev => prev.map(r => r.id === registroActualizado.id ? registroActualizado : r));
        }}
        onIngresar={(registroActualizado) => {
          setRegistroSeleccionado(registroActualizado);
          setRegistros(prev => prev.map(r => r.id === registroActualizado.id ? registroActualizado : r));
        }}
      />

      <Formulario
        isOpen={modalFormularioOpen}
        onClose={() => setModalFormularioOpen(false)}
        onGuardar={(nuevoRegistro) => {
          setRegistros(prev => [{ ...nuevoRegistro, estado: nuevoRegistro.estado || 'pendiente' }, ...prev]);
        }}
      />

      <ModalExportarVerificacion
        isOpen={modalExportarOpen}
        onClose={() => setModalExportarOpen(false)}
        filtroEstado={filtroEstado}
        search={debouncedSearch}
        filtroResponsable={filtroResponsable}
        filtroFecha={filtroFecha}
      />
      {!isLargeScreen && <MenuSide />}
    </>
  );
};

export default Verificacion;
