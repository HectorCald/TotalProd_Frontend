import React, { useState, useCallback } from 'react';
import { useLayout } from '../../../context/LayoutContext';
import SideBar from '../../../components/essentials/SideBar';
import NavBar from '../../../components/essentials/NavBar';
import MenuSide from '../../../components/essentials/MenuSide';
import styles from '../../../modules/home/View.module.css';
import Tabla from '../../../components/common/information/Tabla';
import useSessionCache from '../../../hooks/useSessionCache';
import FetchData from '../../../components/mixed/FetchData';
import proveedorService from '../../../services/proveedorService';
import AgregarEditarProveedor from './modals/AgregarEditarProveedor';
import EliminarProveedor from './modals/EliminarProveedor';
import ViewInfo from './modals/ViewInfo';
import useVirtualPagination from '../../../hooks/useVirtualPagination';

const Proveedores = () => {
  const { isLargeScreen } = useLayout();

  const {
    value: proveedores,
    setValue: setProveedores,
  } = useSessionCache({
    key: 'proveedoresListado',
    defaultValue: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [proveedorSeleccionado, setProveedorSeleccionado] = useState(null);
  const [returnToViewOnDeleteClose, setReturnToViewOnDeleteClose] = useState(false);

  const [search, setSearch] = useState('');

  const mappedProveedores = React.useMemo(() => {
    return (proveedores || []).map(p => ({
      ...p,
      estado_texto: p.is_active !== false ? 'Activo' : 'Inactivo'
    }));
  }, [proveedores]);

  const filteredProveedores = React.useMemo(() => {
    if (!search) return mappedProveedores;
    const s = search.toLowerCase();
    return mappedProveedores.filter(p => 
      (p.name && p.name.toLowerCase().includes(s)) ||
      (p.phone && p.phone.toLowerCase().includes(s))
    );
  }, [mappedProveedores, search]);

  const { visibleItems, hasMore, loadMore } = useVirtualPagination(filteredProveedores, 30);

  const handleProveedoresLoaded = useCallback((data) => {
    setProveedores(data);
    setError(null);
  }, [setProveedores]);

  const handleLoadingStart = useCallback(() => {
    if (proveedores.length === 0) {
      setIsLoading(true);
    }
  }, [proveedores.length]);

  const handleLoadingEnd = useCallback(() => {
    setIsLoading(false);
  }, []);

  const handleError = useCallback((err) => {
    setError(err);
  }, []);


  const columns = [
    {
      header: 'Nombre',
      accessor: 'name',
      style: { fontWeight: 600, color: '#333' },
      hasIcon: true,
      width: '20%',
      isMobileMain: true
    },
    {
      header: 'Descripción',
      accessor: 'description',
      truncate: true,
      width: '25%'
    },
    {
      header: 'Teléfono',
      accessor: 'phone',
      width: '20%'
    },
    {
      header: 'Total Pedidos',
      accessor: 'total_orders',
      width: '20%'
    },
    {
      header: 'Estado',
      accessor: 'estado_texto',
      hasStatusDot: true,
      statusType: (row) => row.is_active !== false ? 'success' : 'error',
      width: '15%',
      isMobileStatus: true
    }
  ];

  return (
    <>
      <NavBar />
      <div className={styles.dashboardContainer}>
        {isLargeScreen && <SideBar />}
        <div className={styles.contentArea}>
          <h1 className={styles.title}>Proveedores</h1>
          <Tabla
            data={visibleItems}
            columns={columns}
            isLoading={isLoading}
            buttonLabel="Nuevo Proveedor"
            onButtonClick={() => {
              setProveedorSeleccionado(null);
              setIsModalOpen(true);
            }}
            searchKeys={['name', 'phone']}
            sortKey="name"
            onRowClick={(proveedor) => {
              setProveedorSeleccionado(proveedor);
              setIsViewModalOpen(true);
            }}
            remote={true}
            searchValue={search}
            onSearchChange={setSearch}
            onLoadMore={hasMore ? loadMore : undefined}
          />
        </div>
      </div>
      <AgregarEditarProveedor
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        proveedorSeleccionado={proveedorSeleccionado}
        onGuardar={(nuevoProveedor) => {
          if (proveedorSeleccionado) {
            setProveedores(prev => prev.map(p => p.id === proveedorSeleccionado.id ? { ...p, ...nuevoProveedor } : p));
            setProveedorSeleccionado(prev => ({ ...prev, ...nuevoProveedor }));
          } else {
            setProveedores(prev => [...prev, { id: nuevoProveedor?.id || Date.now(), ...nuevoProveedor }]);
          }
          setIsModalOpen(false);
        }}
      />
      <EliminarProveedor
        isOpen={isDeleteModalOpen}
        onClose={(wasDeleted) => {
          setIsDeleteModalOpen(false);
          if (returnToViewOnDeleteClose && wasDeleted !== true) {
            setIsViewModalOpen(true);
          }
          setReturnToViewOnDeleteClose(false);
        }}
        proveedorSeleccionado={proveedorSeleccionado}
        onEliminar={(idEliminado) => {
          setProveedores(prev => prev.filter(p => p.id !== idEliminado));
          setReturnToViewOnDeleteClose(false);
          setIsViewModalOpen(false);
        }}
      />
      <ViewInfo
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        proveedor={proveedorSeleccionado}
        showActions={true}
        onEdit={(proveedor) => {
          setProveedorSeleccionado(proveedor);
          setIsModalOpen(true);
        }}
        onDelete={(proveedor) => {
          setReturnToViewOnDeleteClose(true);
          setIsViewModalOpen(false);
          setIsDeleteModalOpen(true);
        }}
        onProveedorUpdated={(proveedorActualizado) => {
          if (!proveedorActualizado?.id) return;
          setProveedores(prev => prev.map(p => p.id === proveedorActualizado.id ? { ...p, ...proveedorActualizado } : p));
          setProveedorSeleccionado(prev => (prev?.id === proveedorActualizado.id ? { ...prev, ...proveedorActualizado } : prev));
        }}
      />
      <FetchData
        service={proveedorService}
        serviceName="proveedorService"
        isOpen={true}
        onDataLoaded={handleProveedoresLoaded}
        onLoadingStart={handleLoadingStart}
        onLoadingEnd={handleLoadingEnd}
        onError={handleError}
      />
      {!isLargeScreen && <MenuSide />}
    </>
  );
};

export default Proveedores;
