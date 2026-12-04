import React, { useMemo, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLayout } from '../../context/LayoutContext';
import { useUser } from '../../context/UserContext';
import { useEmployee } from '../../context/EmployeeContext';
import { useModalStack } from '../../context/ModalStackContext';
import { useToast } from '../../context/ToastContext';
import { SideBarOptions } from '../../constants/SideBarOptions';
import SideBar from '../../components/essentials/SideBar';
import NavBar from '../../components/essentials/NavBar';
import MenuSide from '../../components/essentials/MenuSide';
import styles from './View.module.css';

import Boton from '../../components/common/botones/Boton';
import BotonFlotante from '../../components/common/botones/BotonFlotante';
import Carousel from '../../components/common/widgets/Carousel/Carousel';
import BotonCuadrante from '../../components/common/botones/BotonCuadrante';
import ModalOpcionesAlmacen from '../inventario/almacen/modals/ModalOpcionesAlmacen';
import ModalOpcionesMateriaPrima from '../inventario/materia-prima/modals/ModalOpcionesMateriaPrima';
import ModalOpcionesMovimientos from '../registros-pedidos/movimientos/modals/ModalOpcionesMovimientos';
import ModalOpcionesPedidos from '../registros-pedidos/pedidos/modals/ModalOpcionesPedidos';
import ModalOpcionesRecursosHumanos from '../principal/recursos-humanos/modals/ModalOpcionesRecursosHumanos';
import ModalOrdenarModulos from './modals/ModalOrdenarModulos';
import ModalEncuestaIA from './modals/ModalEncuestaIA';
import Chatbot, { tieneConversacionActiva } from '../principal/chatbot/Chatbot';
import chatbotService from '../../services/chatbotService';
import TarjetaGrafico from '../../components/grafics/TarjetaGrafico';
import GraficoVentas from '../../components/grafics/GraficoVentas';
import GraficoCategorias from '../../components/grafics/GraficoCategorias';
import Skeleton from '../../components/common/widgets/Skeleton';
import useFormatNumber from '../../hooks/useFormatNumber';
import gridStyles from '../../components/layout/LayoutGrid.module.css';
import pedidosAlmacenService from '../../services/pedidosAlmacenService';
import movimientosAlmacenService from '../../services/movimientosAlmacenService';
import gastosService from '../../services/gastosService';

const Home = () => {
  const { isLargeScreen } = useLayout();
  const navigate = useNavigate();
  const { user: userInfo, sucursalSeleccionada: userSucursal } = useUser();
  const { employee: employeeInfo, sucursalSeleccionada: employeeSucursal } = useEmployee();
  const { clearStack } = useModalStack();
  const { showWarning } = useToast();
  const { formatPrice } = useFormatNumber();

  useEffect(() => {
    clearStack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usuario = userInfo || employeeInfo;
  const sucursalSeleccionada = userSucursal || employeeSucursal;
  const isEmployee = !!employeeInfo;

  const nombreUsuario = useMemo(() => {
    if (!usuario) return '';
    if (isEmployee) {
      return `${usuario.first_name || ''} ${usuario.last_name || ''}`.trim() || 'Empleado';
    }
    return `${usuario.firstName || usuario.first_name || ''} ${usuario.lastName || usuario.last_name || ''}`.trim() || 'Usuario';
  }, [usuario, isEmployee]);

  const tieneGraficosInicio = useMemo(() => {
    if (!isEmployee) return false;
    return usuario?.modules?.some(
      m => m.modulos?.clave === 'balance' && ['wer_grafico_inicio', 'ver_grafico_inicio'].includes(m.name)
    );
  }, [isEmployee, usuario]);

  const tieneAccesoChatbot = useMemo(() => {
    if (!isEmployee) return true;
    return Boolean(
      usuario?.modules?.some(
        m => m.modulos?.clave === 'chat_bot' && m.name === 'chat_bot_AI'
      )
    );
  }, [isEmployee, usuario]);

  const tipoEmpresa = sucursalSeleccionada?.empresas?.tipo || userInfo?.empresa?.tipo || employeeInfo?.sucursal?.empresas?.tipo || 'ventas_produccion';
  const isSoloVentas = tipoEmpresa === 'ventas';

  const getCarouselItems = () => {
    const codigoEmpresaRaw = sucursalSeleccionada?.empresas?.codigo || userInfo?.empresa?.codigo || employeeInfo?.sucursal?.empresas?.codigo || '';
    const codigoEmpresa = codigoEmpresaRaw.toLowerCase();

    const filteredSections = SideBarOptions.filter(section => {
      // Para empleados, omitir filtro por empresa — los módulos asignados lo controlan.
      // Solo ocultar para usuarios (owner) cuya empresa no coincida.
      if (section.empresaCodigo && !isEmployee) {
        if (section.empresaCodigo.toLowerCase() !== codigoEmpresa) return false;
      }
      return true;
    });

    const itemsWithoutSubmenu = [];
    const itemsWithSubmenu = [];

    filteredSections.forEach(section => {
      section.items.forEach(item => {
        if (item.id === 'home') return;
        if (isSoloVentas && item.id === 'materia-prima') return;

        let newItem = { ...item };

        if (isEmployee && usuario?.modules) {
          if (newItem.submenu) {
            const filteredSubmenu = newItem.submenu.filter(sub => {
              if (sub.key && sub.key_submenu) {
                return usuario.modules.some(m =>
                  m.modulos?.clave === sub.key && m.name === sub.key_submenu
                );
              }
              if (!sub.key) return true;
              return usuario.modules.some(m =>
                m.modulos?.clave === (newItem.key || sub.key) && m.name === sub.key
              );
            });
            if (filteredSubmenu.length === 0) return;
            newItem.submenu = filteredSubmenu;
          } else if (newItem.key) {
            const hasModule = usuario.modules.some(m => m.modulos?.clave === newItem.key);
            if (!hasModule) return;

            if (newItem.key_submenu) {
              const hasSpecificSubModule = usuario.modules.some(m =>
                m.modulos?.clave === newItem.key && m.name === newItem.key_submenu
              );
              if (!hasSpecificSubModule) return;
            }
          }
        }

        if (item.submenu) {
          itemsWithSubmenu.push(newItem);
        } else {
          itemsWithoutSubmenu.push(newItem);
        }
      });
    });

    return { itemsWithoutSubmenu, itemsWithSubmenu };
  };

  const { itemsWithoutSubmenu: carouselItems, itemsWithSubmenu } = useMemo(() => {
    return getCarouselItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada, userInfo, employeeInfo, isEmployee, isSoloVentas]);

  // En móvil (no-employee), recursos-humanos debe aparecer en el carousel "Descubre más"
  const carouselItemsMobile = useMemo(() => {
    const rh = itemsWithSubmenu.find(i => i.id === 'recursos-humanos');
    return rh ? [...carouselItems, rh] : carouselItems;
  }, [carouselItems, itemsWithSubmenu]);

  const itemsWithSubmenuFiltered = useMemo(() => {
    return itemsWithSubmenu.filter(i => i.id !== 'recursos-humanos');
  }, [itemsWithSubmenu]);

  const [orderVersion, setOrderVersion] = useState(0);

  const storageKey = usuario?.id
    ? `home_modules_order_${isEmployee ? 'emp_' : 'usr_'}${usuario.id}`
    : 'home_modules_order';

  const sortModulesBySavedOrder = (items) => {
    try {
      const savedRaw = localStorage.getItem(storageKey);
      if (!savedRaw) return items;
      const savedOrder = JSON.parse(savedRaw);
      if (!Array.isArray(savedOrder)) return items;
      return [...items].sort((a, b) => {
        const indexA = savedOrder.indexOf(a.id);
        const indexB = savedOrder.indexOf(b.id);
        if (indexA === -1 && indexB === -1) return 0;
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      });
    } catch (e) {
      return items;
    }
  };

  const orderedCarouselItems = useMemo(() => {
    return sortModulesBySavedOrder(carouselItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carouselItems, storageKey, orderVersion]);

  const orderedEmployeeItems = useMemo(() => {
    return sortModulesBySavedOrder([...itemsWithSubmenu, ...carouselItems]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsWithSubmenu, carouselItems, storageKey, orderVersion]);

  const mesActual = useMemo(() => {
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return meses[new Date().getMonth()];
  }, []);

  const [modalOpcionesAlmacenOpen, setModalOpcionesAlmacenOpen] = useState(false);
  const [modalOpcionesMateriaPrimaOpen, setModalOpcionesMateriaPrimaOpen] = useState(false);
  const [modalOpcionesMovimientosOpen, setModalOpcionesMovimientosOpen] = useState(false);
  const [modalOpcionesPedidosOpen, setModalOpcionesPedidosOpen] = useState(false);
  const [modalOpcionesRecursosHumanosOpen, setModalOpcionesRecursosHumanosOpen] = useState(false);
  const [modalOrdenarOpen, setModalOrdenarOpen] = useState(false);
  const [modalEncuestaOpen, setModalEncuestaOpen] = useState(false);
  const [modalChatbotOpen, setModalChatbotOpen] = useState(false);
  const [mostrarSaludoChatbot, setMostrarSaludoChatbot] = useState(
    () => sessionStorage.getItem('chatbot_saludo_pendiente') === '1'
  );
  const [cuotaVerificada, setCuotaVerificada] = useState(false);
  const [cuotaAgotada, setCuotaAgotada] = useState(false);

  useEffect(() => {
    if (!tieneAccesoChatbot || !usuario || !mostrarSaludoChatbot) return;
    let activo = true;
    chatbotService.obtenerCuota().then((data) => {
      if (!activo) return;
      if (data) {
        const agotado = Boolean(data.agotado || data.porcentaje >= 100 || data.used >= data.limit);
        setCuotaAgotada(agotado);
        if (agotado) {
          try {
            sessionStorage.removeItem('chatbot_saludo_pendiente');
          } catch {
            // Ignorar error de almacenamiento
          }
          setMostrarSaludoChatbot(false);
        }
      }
      setCuotaVerificada(true);
    });
    return () => {
      activo = false;
    };
  }, [tieneAccesoChatbot, usuario, mostrarSaludoChatbot]);

  const cerrarSaludoChatbot = () => {
    try {
      sessionStorage.removeItem('chatbot_saludo_pendiente');
    } catch {
      // Ignorar error de almacenamiento
    }
    setMostrarSaludoChatbot(false);
  };

  const tieneChatPrevio = useMemo(() => {
    if (!usuario) return false;
    return tieneConversacionActiva(usuario.id);
  }, [usuario]);
  const [resumenMesActual, setResumenMesActual] = useState({
    ventasTotal: 0,
    ventasCantidad: 0,
    ventasAnterior: null,
    pedidosTotal: 0,
    pedidosCantidad: 0,
    pedidosAnterior: null,
    gastosTotal: 0,
    gastosCantidad: 0,
    gastosAnterior: null,
    mesAnteriorLabel: null
  });
  const [ventasAnuales, setVentasAnuales] = useState([]);
  const [categoriasMesActual, setCategoriasMesActual] = useState({ totalProductos: 0, categorias: [] });
  const [cargandoGraficos, setCargandoGraficos] = useState(false);
  const [resumenHoy, setResumenHoy] = useState({ ventas: 0, gastos: 0 });
  const [cargandoHoy, setCargandoHoy] = useState(false);

  const mostrarGraficosInicio = isLargeScreen && (!isEmployee || tieneGraficosInicio);
  const mostrarResumenHoyMobile = !isLargeScreen && !isEmployee;

  useEffect(() => {
    if (!mostrarResumenHoyMobile || !sucursalSeleccionada?.id) return;

    let activo = true;
    const cargarResumenHoy = async () => {
      setCargandoHoy(true);
      try {
        const hoy = new Date();
        const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
        const filtroHoy = { inicio: hoyStr, fin: hoyStr, fechaStrInicio: hoyStr, fechaStrFin: hoyStr };

        const [resVentasHoy, resGastosHoy] = await Promise.all([
          movimientosAlmacenService.getResumenBalance(filtroHoy, 'salida', 'finalizado'),
          gastosService.getResumenBalance(filtroHoy)
        ]);

        if (!activo) return;
        setResumenHoy({
          ventas: resVentasHoy?.success ? (Number(resVentasHoy.data?.total) || 0) : 0,
          gastos: resGastosHoy?.success ? (Number(resGastosHoy.data?.total) || 0) : 0
        });
      } catch (error) {
        console.error('Error al cargar resumen de hoy:', error);
      } finally {
        if (activo) setCargandoHoy(false);
      }
    };

    cargarResumenHoy();
    return () => {
      activo = false;
    };
  }, [mostrarResumenHoyMobile, sucursalSeleccionada?.id]);

  useEffect(() => {
    if (!mostrarGraficosInicio || !sucursalSeleccionada?.id) return;

    let activo = true;
    const cargarEstadisticasInicio = async () => {
      setCargandoGraficos(true);
      try {
        const [resVentasAnuales, resPedidosAnuales, resGastosAnuales] = await Promise.all([
          movimientosAlmacenService.getVentasAnuales(sucursalSeleccionada.id),
          pedidosAlmacenService.getPedidosAnuales(sucursalSeleccionada.id),
          gastosService.getGastosAnuales(sucursalSeleccionada.id)
        ]);

        if (!activo) return;

        const mesesBase = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const ventasPayload = resVentasAnuales?.success ? resVentasAnuales.data : null;
        const ventasList = Array.isArray(ventasPayload?.resumenAnual) ? ventasPayload.resumenAnual : [];
        const pedidosList = resPedidosAnuales?.success && Array.isArray(resPedidosAnuales.data) ? resPedidosAnuales.data : [];
        const gastosList = resGastosAnuales?.success && Array.isArray(resGastosAnuales.data) ? resGastosAnuales.data : [];

        const ventasMap = new Map(ventasList.map(item => [item.fecha, item]));
        const pedidosMap = new Map(pedidosList.map(item => [item.fecha, item]));
        const gastosMap = new Map(gastosList.map(item => [item.fecha, item]));

        const mesActualIdx = new Date().getMonth();
        const mesActualKey = mesesBase[mesActualIdx];
        const mesAnteriorKey = mesActualIdx > 0 ? mesesBase[mesActualIdx - 1] : null;
        const ventaMes = ventasMap.get(mesActualKey);
        const pedidoMes = pedidosMap.get(mesActualKey);
        const gastoMes = gastosMap.get(mesActualKey);
        const ventaAnt = mesAnteriorKey ? ventasMap.get(mesAnteriorKey) : null;
        const pedidoAnt = mesAnteriorKey ? pedidosMap.get(mesAnteriorKey) : null;
        const gastoAnt = mesAnteriorKey ? gastosMap.get(mesAnteriorKey) : null;

        setResumenMesActual({
          ventasTotal: ventaMes?.total ?? 0,
          ventasCantidad: ventaMes?.cantidad ?? 0,
          ventasAnterior: mesAnteriorKey ? (ventaAnt?.total ?? 0) : null,
          pedidosTotal: pedidoMes?.total ?? 0,
          pedidosCantidad: pedidoMes?.cantidad ?? 0,
          pedidosAnterior: mesAnteriorKey ? (pedidoAnt?.total ?? 0) : null,
          gastosTotal: gastoMes?.total ?? 0,
          gastosCantidad: gastoMes?.cantidad ?? 0,
          gastosAnterior: mesAnteriorKey ? (gastoAnt?.total ?? 0) : null,
          mesAnteriorLabel: mesAnteriorKey
        });

        setVentasAnuales(mesesBase.map(mes => ({
          fecha: mes,
          Ventas: ventasMap.get(mes)?.total ?? 0,
          Pedidos: pedidosMap.get(mes)?.cantidad ?? 0,
          Gastos: gastosMap.get(mes)?.total ?? 0
        })));

        const catInfo = ventasPayload?.categoriasMesActual;
        setCategoriasMesActual({
          totalProductos: catInfo?.totalProductos ?? 0,
          categorias: Array.isArray(catInfo?.categorias) ? catInfo.categorias : []
        });
      } catch (error) {
        console.error('Error al cargar estadísticas de inicio:', error);
      } finally {
        if (activo) setCargandoGraficos(false);
      }
    };

    cargarEstadisticasInicio();
    return () => {
      activo = false;
    };
  }, [mostrarGraficosInicio, sucursalSeleccionada?.id]);

  const handleItemClick = (item) => {
    if (item.isBuilding) {
      showWarning('En reparación', 'Este módulo está en reparación');
      return;
    }
    if (item.submenu) {
      if (item.submenu.length === 1 && item.submenu[0].route) {
        navigate(item.submenu[0].route);
        return;
      }
      if (item.id === 'almacen') setModalOpcionesAlmacenOpen(true);
      else if (item.id === 'materia-prima') setModalOpcionesMateriaPrimaOpen(true);
      else if (item.id === 'movimientos') {
        if (isSoloVentas) navigate('/movimientos/almacen');
        else setModalOpcionesMovimientosOpen(true);
      }
      else if (item.id === 'pedidos') {
        if (isSoloVentas) navigate('/pedidos/almacen');
        else setModalOpcionesPedidosOpen(true);
      }
      else if (item.id === 'recursos-humanos') setModalOpcionesRecursosHumanosOpen(true);
      else if (item.submenu.length > 0 && item.submenu[0].route) {
        navigate(item.submenu[0].route);
      }
    } else {
      navigate(item.route);
    }
  };

  const getMobileModuleTitle = (item) => ({
    'recursos-humanos': 'RRHH',
    'ruta-comercial': 'Ruta',
    'Mi Producción': 'Mi Prod.',
    'almacen': 'Almacén',
  }[item.id] || item.title);

  return (
    <>
      <NavBar />
      <div className={styles.dashboardContainer}>
        {isLargeScreen && <SideBar />}
        <div className={styles.contentArea}>
          {isLargeScreen ? (
            !isEmployee || tieneGraficosInicio ? (
              <>
                <h1 className={styles.title}>Inicio</h1>
                <div className={gridStyles.layoutGrid}>
                  <TarjetaGrafico
                    titulo={`Ventas · ${mesActual}`}
                    icon="trending-up"
                    valor={resumenMesActual.ventasTotal}
                    valorAnterior={resumenMesActual.ventasAnterior}
                    labelAnterior={resumenMesActual.mesAnteriorLabel}
                    subtitulo={`${resumenMesActual.ventasCantidad} ${resumenMesActual.ventasCantidad === 1 ? 'venta' : 'ventas'}`}
                    cargando={cargandoGraficos}
                    color="#6366f1"
                  />
                  <TarjetaGrafico
                    titulo={`Pedidos · ${mesActual}`}
                    icon="package"
                    valor={resumenMesActual.pedidosTotal}
                    valorAnterior={resumenMesActual.pedidosAnterior}
                    labelAnterior={resumenMesActual.mesAnteriorLabel}
                    subtitulo={`${resumenMesActual.pedidosCantidad} ${resumenMesActual.pedidosCantidad === 1 ? 'pedido' : 'pedidos'}`}
                    cargando={cargandoGraficos}
                    color="#f97316"
                  />
                  <TarjetaGrafico
                    titulo={`Gastos · ${mesActual}`}
                    icon="receipt"
                    valor={resumenMesActual.gastosTotal}
                    valorAnterior={resumenMesActual.gastosAnterior}
                    labelAnterior={resumenMesActual.mesAnteriorLabel}
                    subtitulo={`${resumenMesActual.gastosCantidad} ${resumenMesActual.gastosCantidad === 1 ? 'gasto' : 'gastos'}`}
                    cargando={cargandoGraficos}
                    color="#ef4444"
                  />
                </div>

                <div className={gridStyles.layoutGrid} style={{ marginTop: '20px' }}>
                  <div style={{ gridColumn: 'span 2', height: '100%' }}>
                    <GraficoVentas data={ventasAnuales} cargando={cargandoGraficos} />
                  </div>
                  <div style={{ gridColumn: 'span 1', height: '100%' }}>
                    <GraficoCategorias
                      data={categoriasMesActual.categorias}
                      total={categoriasMesActual.totalProductos}
                      cargando={cargandoGraficos}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h1 className={styles.title}>Módulos Asignados</h1>
                  <i
                    className="bx bx-pencil"
                    style={{ color: 'var(--primary-color)', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
                    onClick={() => setModalOrdenarOpen(true)}
                    title="Organizar módulos"
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', padding: '0 5px' }}>
                  {orderedEmployeeItems.map(item => (
                    <BotonCuadrante
                      key={item.id}
                      icon={item.icon}
                      title={item.title}
                      onClick={() => handleItemClick(item)}
                      isNew={item.isNew}
                      isBuilding={item.isBuilding}
                    />
                  ))}
                </div>
              </>
            )
          ) : (
            <>
              {mostrarResumenHoyMobile && (
                <>
                  <div className={styles.mobileSectionHeader}>
                    <h1 className={styles.title}>Hoy</h1>
                  </div>
                  <div className={styles.mobileSectionCard}>
                    <div className={styles.mobileHoyGrid}>
                      {[
                        {
                          key: 'ventas-hoy',
                          label: 'Ventas',
                          valor: resumenHoy.ventas,
                          icon: 'trending-up',
                          color: '#6366f1',
                          bg: 'rgba(99, 102, 241, 0.12)'
                        },
                        {
                          key: 'gastos-hoy',
                          label: 'Gastos',
                          valor: resumenHoy.gastos,
                          icon: 'receipt',
                          color: '#ef4444',
                          bg: 'rgba(239, 68, 68, 0.12)'
                        }
                      ].map(card => (
                        <div key={card.key} className={styles.mobileHoyCard}>
                          {cargandoHoy ? (
                            <>
                              <div className={styles.mobileHoyHeader}>
                                <Skeleton width="28px" height="28px" borderRadius="5px" />
                                <Skeleton width="55px" height="13px" />
                              </div>
                              <Skeleton width="90px" height="20px" />
                            </>
                          ) : (
                            <>
                              <div className={styles.mobileHoyHeader}>
                                <span
                                  className={styles.mobileHoyIcon}
                                  style={{ backgroundColor: card.bg, color: card.color }}
                                >
                                  <i className={`bx bx-${card.icon}`} />
                                </span>
                                <span className={styles.mobileHoyLabel}>{card.label}</span>
                              </div>
                              <span className={styles.mobileHoyValor}>Bs. {formatPrice(card.valor)}</span>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {isEmployee ? (
                <>
                  <div className={styles.mobileSectionHeader}>
                    <h1 className={styles.title}>Módulos Asignados</h1>
                    <i
                      className="bx bx-pencil"
                      style={{ color: 'var(--primary-color)', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
                      onClick={() => setModalOrdenarOpen(true)}
                      title="Organizar módulos"
                    />
                  </div>
                  <div className={styles.mobileSectionCard}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                      {orderedEmployeeItems.map(item => (
                        <BotonCuadrante
                          key={item.id}
                          icon={item.icon}
                          title={getMobileModuleTitle(item)}
                          onClick={() => handleItemClick(item)}
                          isNew={item.isNew}
                          isBuilding={item.isBuilding}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.mobileSectionHeader}>
                    <h1 className={styles.title}>Descubre más</h1>
                    <i
                      className="bx bx-pencil"
                      style={{ color: 'var(--primary-color)', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
                      onClick={() => setModalOrdenarOpen(true)}
                      title="Organizar módulos"
                    />
                  </div>
                  <div className={styles.mobileSectionCard}>
                    <Carousel
                      items={sortModulesBySavedOrder(carouselItemsMobile)}
                      itemsPerPage={3}
                      renderItem={(item) => (
                        <BotonCuadrante
                          key={item.id}
                          icon={item.icon}
                          title={getMobileModuleTitle(item)}
                          onClick={() => handleItemClick(item)}
                          isNew={item.isNew}
                          isBuilding={item.isBuilding}
                        />
                      )}
                    />
                  </div>

                  {itemsWithSubmenuFiltered.length > 0 && (
                    <>
                      <div className={styles.mobileSectionHeader}>
                        <h1 className={styles.title}>Gestión</h1>
                      </div>
                      <div className={styles.mobileSectionCard}>
                        <div style={{ display: 'grid', gridTemplateColumns: itemsWithSubmenuFiltered.length === 3 ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: '10px' }}>
                          {itemsWithSubmenuFiltered.map(item => (
                            <BotonCuadrante
                              key={item.id}
                              icon={item.icon}
                              title={getMobileModuleTitle(item)}
                              onClick={() => handleItemClick(item)}
                              isNew={item.isNew}
                              isBuilding={item.isBuilding}
                            />
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {!isLargeScreen && <MenuSide />}

      <ModalOpcionesAlmacen isOpen={modalOpcionesAlmacenOpen} onClose={() => setModalOpcionesAlmacenOpen(false)} />
      <ModalOpcionesMateriaPrima isOpen={modalOpcionesMateriaPrimaOpen} onClose={() => setModalOpcionesMateriaPrimaOpen(false)} />
      <ModalOpcionesMovimientos isOpen={modalOpcionesMovimientosOpen} onClose={() => setModalOpcionesMovimientosOpen(false)} />
      <ModalOpcionesPedidos isOpen={modalOpcionesPedidosOpen} onClose={() => setModalOpcionesPedidosOpen(false)} />
      <ModalOpcionesRecursosHumanos isOpen={modalOpcionesRecursosHumanosOpen} onClose={() => setModalOpcionesRecursosHumanosOpen(false)} />
      <ModalOrdenarModulos
        isOpen={modalOrdenarOpen}
        onClose={() => setModalOrdenarOpen(false)}
        modules={isEmployee ? orderedEmployeeItems : sortModulesBySavedOrder(carouselItemsMobile)}
        storageKey={storageKey}
        onSave={() => setOrderVersion(v => v + 1)}
      />
      <ModalEncuestaIA
        isOpen={modalEncuestaOpen}
        onClose={() => setModalEncuestaOpen(false)}
      />

      {tieneAccesoChatbot && (
        <>
          {mostrarSaludoChatbot && usuario && !modalChatbotOpen && cuotaVerificada && !cuotaAgotada && (
            <div
              className={styles.chatbotInviteBubble}
              style={{ bottom: !isLargeScreen ? '168px' : '98px' }}
              onClick={() => {
                cerrarSaludoChatbot();
                setModalChatbotOpen(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  cerrarSaludoChatbot();
                  setModalChatbotOpen(true);
                }
              }}
            >
              <button
                type="button"
                className={styles.chatbotInviteClose}
                aria-label="Cerrar aviso"
                onClick={(e) => {
                  e.stopPropagation();
                  cerrarSaludoChatbot();
                }}
              >
                ×
              </button>
              <p className={styles.chatbotInviteTitle}>¡Hola, {nombreUsuario}!</p>
              <p className={styles.chatbotInviteText}>
                {tieneChatPrevio
                  ? '¿Necesitas otro dato? Continúa consultando con Carlos.'
                  : 'Prueba nuestro chat con Carlos y hazle tu primera consulta.'}
              </p>
            </div>
          )}

          <BotonFlotante
            onClick={() => {
              cerrarSaludoChatbot();
              setModalChatbotOpen(true);
            }}
            iconName="bot"
            ariaLabel="Abrir Chatbot"
            style={{ bottom: !isLargeScreen ? '100px' : undefined }}
          />

          <Chatbot
            isOpen={modalChatbotOpen}
            onClose={() => setModalChatbotOpen(false)}
            onCuotaChange={(c) => {
              if (!c) return;
              setCuotaAgotada(Boolean(c.agotado || c.porcentaje >= 100 || c.used >= c.limit));
            }}
          />
        </>
      )}
    </>
  );
};

export default Home;
