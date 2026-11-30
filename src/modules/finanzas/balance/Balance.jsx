import React, { useState, useMemo, useEffect } from 'react';
import { useLayout } from '../../../context/LayoutContext';
import SideBar from '../../../components/essentials/SideBar';
import NavBar from '../../../components/essentials/NavBar';
import MenuSide from '../../../components/essentials/MenuSide';
import viewStyles from '../../../modules/home/View.module.css';
import styles from './Balance.module.css';
import Link from '../../../components/common/outputs/Link';
import DateRibbon from '../../../components/common/widgets/DateRibbon/DateRibbon';
import Skeleton from '../../../components/common/widgets/Skeleton';
import NoData from '../../../components/common/widgets/NoData';
import movimientosAlmacenService from '../../../services/movimientosAlmacenService';
import gastosService from '../../../services/gastosService';
import deudasService from '../../../services/deudasService';
import { parseDateWithoutOffset } from '../../../utils/dateUtils';
import Top10MasVendidos from './modals/top10MasVendidos';

const parseNum = (v) => {
    if (v === null || v === undefined) return 0;
    const str = typeof v === 'string' ? v.replace(',', '.') : v;
    const n = parseFloat(str);
    return isNaN(n) ? 0 : n;
};

const formatPrecio = (val) => {
    const num = parseNum(val);
    const [intPart, decPart] = num.toFixed(2).split('.');
    const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${intFormatted},${decPart}`;
};

const metodosPago = [
    { value: 'qr', label: 'QR', icon: 'qr', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.12)' },
    { value: 'transferencia', label: 'Transferencia', icon: 'transfer', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' },
    { value: 'efectivo', label: 'Efectivo', icon: 'money', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
    { value: 'credito', label: 'Crédito', icon: 'credit-card', color: '#f97316', bg: 'rgba(249, 115, 22, 0.12)' },
    { value: 'otros', label: 'Otros', icon: 'dots-horizontal-rounded', color: '#71717a', bg: 'rgba(113, 113, 122, 0.12)' }
];

// Dado un valor de fecha de la cinta y el tipo, calcula inicio y fin del periodo
const calcFiltroFecha = (selectedDate, tipoBalance) => {
    if (!selectedDate) return null;
    
    // Fecha personalizada: el valor viene como 'inicio__fin'
    if (tipoBalance === 'personalizada') {
        if (selectedDate.includes('__')) {
            const [inicio, fin] = selectedDate.split('__');
            return {
                inicio,
                fin,
                fechaStrInicio: inicio,
                fechaStrFin: fin
            };
        }
        return null;
    }
    
    if (tipoBalance === 'anual') {
        const y = String(selectedDate).length === 4 ? selectedDate : String(parseDateWithoutOffset(selectedDate)?.getFullYear() || selectedDate);
        return { 
            inicio: `${y}-01-01`, 
            fin: `${y}-12-31`,
            fechaStrInicio: `${y}-01-01`,
            fechaStrFin: `${y}-12-31`
        };
    }

    const d = parseDateWithoutOffset(selectedDate);
    if (!d || isNaN(d.getTime())) return null;

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${day}`;
    
    if (tipoBalance === 'diario') {
        return { 
            inicio: dateStr, 
            fin: dateStr,
            fechaStrInicio: dateStr,
            fechaStrFin: dateStr
        };
    } else if (tipoBalance === 'mensual') {
        const lastDay = new Date(y, parseInt(m, 10), 0).getDate();
        const dateStrFin = `${y}-${m}-${String(lastDay).padStart(2, '0')}`;
        return { 
            inicio: `${y}-${m}-01`, 
            fin: dateStrFin,
            fechaStrInicio: `${y}-${m}-01`,
            fechaStrFin: dateStrFin
        };
    } else if (tipoBalance === 'semanal') {
        const finDate = parseDateWithoutOffset(selectedDate);
        finDate.setDate(finDate.getDate() + 6);
        
        const y2 = finDate.getFullYear();
        const m2 = String(finDate.getMonth() + 1).padStart(2, '0');
        const day2 = String(finDate.getDate()).padStart(2, '0');
        const dateStrFin = `${y2}-${m2}-${day2}`;
        
        return { 
            inicio: dateStr, 
            fin: dateStrFin,
            fechaStrInicio: dateStr,
            fechaStrFin: dateStrFin
        };
    }
    return null;
};

const Balance = () => {
  const { isLargeScreen } = useLayout();
  const [tipoBalance, setTipoBalance] = useState('diario');
  const [selectedDate, setSelectedDate] = useState(() => {
      const today = new Date();
      return today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  });
  const [resumenVentas, setResumenVentas] = useState({ total: 0, porMetodo: {} });
  const [loading, setLoading] = useState(false);
  const [deudasSaldoTotal, setDeudasSaldoTotal] = useState(0);
  const [loadingDeudas, setLoadingDeudas] = useState(false);
  const [resumenGastos, setResumenGastos] = useState({ total: 0, porMetodo: {} });
  const [loadingGastos, setLoadingGastos] = useState(false);
  const [topProductos, setTopProductos] = useState([]);
  const [loadingTopProductos, setLoadingTopProductos] = useState(false);
  const [topClientes, setTopClientes] = useState([]);
  const [loadingTopClientes, setLoadingTopClientes] = useState(false);
  const [isTop10Open, setIsTop10Open] = useState(false);
  const [isTop10ClientesOpen, setIsTop10ClientesOpen] = useState(false);

  const filtroFecha = useMemo(() => calcFiltroFecha(selectedDate, tipoBalance), [selectedDate, tipoBalance]);

  useEffect(() => {
      let isMounted = true;
      const fetchIngresos = async () => {
          if (!filtroFecha) {
              setResumenVentas({ total: 0, porMetodo: {} });
              return;
          }
          setLoading(true);
          try {
              const res = await movimientosAlmacenService.getResumenBalance(filtroFecha, 'salida', 'finalizado');
              if (isMounted) {
                  if (res && res.success && res.data) {
                      setResumenVentas({
                          total: parseNum(res.data.total),
                          porMetodo: res.data.porMetodo || {}
                      });
                  } else {
                      setResumenVentas({ total: 0, porMetodo: {} });
                  }
              }
          } catch (error) {
              console.error('Error al obtener ingresos:', error);
              if (isMounted) setResumenVentas({ total: 0, porMetodo: {} });
          } finally {
              if (isMounted) setLoading(false);
          }
      };

      fetchIngresos();
      return () => {
          isMounted = false;
      };
  }, [filtroFecha]);

  useEffect(() => {
      let isMounted = true;
      const fetchGastos = async () => {
          if (!filtroFecha) {
              setResumenGastos({ total: 0, porMetodo: {} });
              return;
          }
          setLoadingGastos(true);
          try {
              const res = await gastosService.getResumenBalance(filtroFecha);
              if (isMounted) {
                  if (res && res.success && res.data) {
                      setResumenGastos({
                          total: parseNum(res.data.total),
                          porMetodo: res.data.porMetodo || {}
                      });
                  } else {
                      setResumenGastos({ total: 0, porMetodo: {} });
                  }
              }
          } catch (error) {
              console.error('Error al obtener gastos:', error);
              if (isMounted) setResumenGastos({ total: 0, porMetodo: {} });
          } finally {
              if (isMounted) setLoadingGastos(false);
          }
      };

      fetchGastos();
      return () => {
          isMounted = false;
      };
  }, [filtroFecha]);

  useEffect(() => {
      let isMounted = true;
      const fetchDeudas = async () => {
          if (!filtroFecha) {
              setDeudasSaldoTotal(0);
              return;
          }
          setLoadingDeudas(true);
          try {
              const res = await deudasService.getResumenBalance(filtroFecha);
              if (isMounted) {
                  if (res && res.success && res.data) {
                      setDeudasSaldoTotal(parseNum(res.data.saldoTotal));
                  } else {
                      setDeudasSaldoTotal(0);
                  }
              }
          } catch (error) {
              console.error('Error al obtener deudas:', error);
              if (isMounted) setDeudasSaldoTotal(0);
          } finally {
              if (isMounted) setLoadingDeudas(false);
          }
      };

      fetchDeudas();
      return () => {
          isMounted = false;
      };
  }, [filtroFecha]);

  useEffect(() => {
      let isMounted = true;
      const fetchTopProductos = async () => {
          if (!filtroFecha) {
              setTopProductos([]);
              return;
          }
          setLoadingTopProductos(true);
          try {
              const res = await movimientosAlmacenService.getTopProductosVendidos(filtroFecha, 'finalizado');
              if (isMounted) {
                  if (res && res.success && res.data) {
                      setTopProductos(res.data);
                  } else {
                      setTopProductos([]);
                  }
              }
          } catch (error) {
              console.error('Error al obtener top productos vendidos:', error);
              if (isMounted) setTopProductos([]);
          } finally {
              if (isMounted) setLoadingTopProductos(false);
          }
      };

      fetchTopProductos();
      return () => {
          isMounted = false;
      };
  }, [filtroFecha]);

  useEffect(() => {
      let isMounted = true;
      const fetchTopClientes = async () => {
          if (!filtroFecha) {
              setTopClientes([]);
              return;
          }
          setLoadingTopClientes(true);
          try {
              const res = await movimientosAlmacenService.getTopClientesCompradores(filtroFecha, 'finalizado');
              if (isMounted) {
                  if (res && res.success && res.data) {
                      setTopClientes(res.data);
                  } else {
                      setTopClientes([]);
                  }
              }
          } catch (error) {
              console.error('Error al obtener top clientes compradores:', error);
              if (isMounted) setTopClientes([]);
          } finally {
              if (isMounted) setLoadingTopClientes(false);
          }
      };

      fetchTopClientes();
      return () => {
          isMounted = false;
      };
  }, [filtroFecha]);

  const ingresosTotales = resumenVentas.total || 0;
  const ventasPorMetodo = resumenVentas.porMetodo || {};
  const egresosTotales = resumenGastos.total || 0;
  const gastosPorMetodo = resumenGastos.porMetodo || {};

  const totalGeneral = (ingresosTotales || 0) - (egresosTotales || 0);
  const totalGanancias = (totalGeneral || 0) - (deudasSaldoTotal || 0);

  const kpiCards = [
      {
          key: 'ingresos',
          title: 'Ingresos Totales',
          value: ingresosTotales || 0,
          icon: 'trending-up',
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.12)',
          loadingCard: loading,
          footer: <span style={{ color: '#16a34a', fontWeight: 600 }}>Ventas</span>
      },
      {
          key: 'egresos',
          title: 'Egresos Totales',
          value: egresosTotales || 0,
          icon: 'receipt',
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          loadingCard: loadingGastos,
          footer: <span style={{ color: '#dc2626', fontWeight: 600 }}>Pagos</span>
      },
      {
          key: 'totalGeneral',
          title: 'Total General',
          value: totalGeneral || 0,
          icon: 'bar-chart-alt-2',
          color: '#3b82f6',
          bg: 'rgba(59, 130, 246, 0.12)',
          loadingCard: loading || loadingGastos,
          footer: (
              <>
                  <span style={{ color: '#16a34a', fontWeight: 600 }}>Ingresos</span>
                  {' − '}
                  <span style={{ color: '#dc2626', fontWeight: 600 }}>Egresos</span>
              </>
          )
      },
      {
          key: 'deudas',
          title: 'Deudas Pendientes',
          value: deudasSaldoTotal || 0,
          icon: 'time-five',
          color: '#f97316',
          bg: 'rgba(249, 115, 22, 0.12)',
          loadingCard: loadingDeudas,
          footer: <span style={{ color: '#ea580c', fontWeight: 600 }}>Total Deudas</span>
      },
      {
          key: 'ganancias',
          title: 'Total Ganancias',
          value: totalGanancias || 0,
          icon: 'wallet',
          color: '#6366f1',
          bg: 'rgba(99, 102, 241, 0.12)',
          loadingCard: loading || loadingGastos || loadingDeudas,
          fullMobile: true,
          footer: (
              <>
                  <span style={{ color: '#2563eb', fontWeight: 600 }}>Total General</span>
                  {' − '}
                  <span style={{ color: '#ea580c', fontWeight: 600 }}>Deudas</span>
              </>
          )
      }
  ];

  return (
    <>
      <NavBar />
      <div className={viewStyles.dashboardContainer}>
        {isLargeScreen && <SideBar />}
        <div className={viewStyles.contentArea}>
          
            <h1 className={viewStyles.title}>Balance {tipoBalance.charAt(0).toUpperCase() + tipoBalance.slice(1)}</h1>
            
            <DateRibbon 
                onTipoFechaChange={setTipoBalance} 
                onDateSelected={setSelectedDate} 
            />

            <div className={styles.kpiGrid}>
                {kpiCards.map(card => (
                    <div
                        key={card.key}
                        className={`${styles.card} ${card.fullMobile ? styles.kpiCardFullMobile : ''}`}
                    >
                        {card.loadingCard ? (
                            <>
                                <div className={styles.kpiHeader}>
                                    <Skeleton width="32px" height="32px" borderRadius="9px" />
                                    <Skeleton width="65%" height="14px" />
                                </div>
                                <Skeleton width="80%" height="24px" />
                                <div className={styles.kpiFooter}>
                                    <Skeleton width="55%" height="12px" />
                                </div>
                            </>
                        ) : (
                            <>
                                <div className={styles.kpiHeader}>
                                    <span
                                        className={styles.iconSquircle}
                                        style={{ backgroundColor: card.bg, color: card.color }}
                                    >
                                        <i className={`bx bx-${card.icon}`} />
                                    </span>
                                    <h3 className={styles.kpiTitle}>{card.title}</h3>
                                </div>
                                <span className={styles.kpiValue}>Bs. {formatPrecio(card.value)}</span>
                                <div className={styles.kpiFooter}>{card.footer}</div>
                            </>
                        )}
                    </div>
                ))}
            </div>

            <div className={styles.mainSplitGrid}>
                <div className={`${styles.splitCol} ${styles.colResumenMetodos}`}>
                    <div className={styles.sectionHeader}>
                        <h3 className={styles.sectionTitle}>Resumen por Método de Pago</h3>
                    </div>
                    <div className={styles.metodosGrid}>
                        {loading || loadingGastos ? (
                            Array.from({ length: 5 }).map((_, idx) => (
                                <div
                                    key={idx}
                                    className={`${styles.card} ${idx === 4 ? styles.metodoCardFull : ''}`}
                                >
                                    <div className={styles.metodoHeader}>
                                        <Skeleton width="32px" height="32px" borderRadius="9px" />
                                        <Skeleton width="55%" height="16px" />
                                    </div>
                                    <div className={styles.metodoFilas}>
                                        <Skeleton width="100%" height="16px" />
                                        <Skeleton width="100%" height="16px" />
                                    </div>
                                    <div className={styles.metodoBalance}>
                                        <Skeleton width="100%" height="18px" />
                                    </div>
                                </div>
                            ))
                        ) : (
                            metodosPago.map((method, idx) => {
                                const ventasM = ventasPorMetodo[method.value] || 0;
                                const gastosM = gastosPorMetodo[method.value] || 0;
                                const balanceM = ventasM - gastosM;
                                
                                return (
                                    <div
                                        key={method.value}
                                        className={`${styles.card} ${idx === metodosPago.length - 1 ? styles.metodoCardFull : ''}`}
                                    >
                                        <div className={styles.metodoHeader}>
                                            <span
                                                className={styles.iconSquircle}
                                                style={{ backgroundColor: method.bg, color: method.color }}
                                            >
                                                <i className={`bx bx-${method.icon}`} />
                                            </span>
                                            <h4 className={styles.metodoNombre}>{method.label}</h4>
                                        </div>
                                        <div className={styles.metodoFilas}>
                                            <div className={styles.metodoFila}>
                                                <span className={styles.metodoLabel}>Ventas</span>
                                                <span className={styles.metodoValor} style={{ color: '#16a34a' }}>
                                                    Bs. {formatPrecio(ventasM)}
                                                </span>
                                            </div>
                                            <div className={styles.metodoFila}>
                                                <span className={styles.metodoLabel}>Gastos</span>
                                                <span className={styles.metodoValor} style={{ color: '#dc2626' }}>
                                                    Bs. {formatPrecio(gastosM)}
                                                </span>
                                            </div>
                                        </div>
                                        <div className={styles.metodoBalance}>
                                            <span className={styles.metodoBalanceLabel}>Balance</span>
                                            <span
                                                className={styles.metodoBalanceValor}
                                                style={{ color: balanceM < 0 ? '#dc2626' : '#18181b' }}
                                            >
                                                Bs. {formatPrecio(balanceM)}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className={`${styles.splitCol} ${styles.colOtrosDetalles}`}>
                    <div className={styles.sectionHeader}>
                        <h3 className={styles.sectionTitle}>Otros Detalles</h3>
                    </div>
                    <div className={styles.topsStack}>
                        {[
                            {
                                key: 'productos',
                                title: 'Top 5 Productos Más Vendidos',
                                icon: 'trophy',
                                color: '#f59e0b',
                                bg: 'rgba(245, 158, 11, 0.12)',
                                loadingCard: loadingTopProductos,
                                items: topProductos,
                                emptyIcon: 'box',
                                emptyDetail: 'No hay información para mostrar',
                                formatValue: (prod) => `${prod.cantidad} uds.`,
                                valueColor: '#16a34a',
                                onShowAll: () => setIsTop10Open(true)
                            },
                            {
                                key: 'clientes',
                                title: 'Top 5 Mejores Clientes',
                                icon: 'user-check',
                                color: '#6366f1',
                                bg: 'rgba(99, 102, 241, 0.12)',
                                loadingCard: loadingTopClientes,
                                items: topClientes,
                                emptyIcon: 'user',
                                emptyDetail: 'No hay compras de clientes en este periodo',
                                formatValue: (cliente) => `Bs. ${formatPrecio(cliente.total)}`,
                                valueColor: '#6366f1',
                                onShowAll: () => setIsTop10ClientesOpen(true)
                            }
                        ].map(ranking => (
                            ranking.loadingCard ? (
                                <div key={ranking.key} className={`${styles.card} ${styles.topCard}`}>
                                    <div className={styles.metodoHeader}>
                                        <Skeleton width="32px" height="32px" borderRadius="9px" />
                                        <Skeleton width="55%" height="16px" />
                                    </div>
                                    <Skeleton width="100%" height="18px" />
                                    <Skeleton width="100%" height="18px" />
                                    <Skeleton width="100%" height="18px" />
                                    <Skeleton width="100%" height="18px" />
                                </div>
                            ) : ranking.items.length > 0 ? (
                                <div key={ranking.key} className={`${styles.card} ${styles.topCard}`}>
                                    <div className={styles.metodoHeader}>
                                        <span
                                            className={styles.iconSquircle}
                                            style={{ backgroundColor: ranking.bg, color: ranking.color }}
                                        >
                                            <i className={`bx bx-${ranking.icon}`} />
                                        </span>
                                        <h4 className={styles.metodoNombre}>{ranking.title}</h4>
                                    </div>
                                    <div className={styles.topList}>
                                        {ranking.items.slice(0, 5).map((item, idx) => (
                                            <div key={item.id || idx} className={styles.topRow}>
                                                <div className={styles.topLeft}>
                                                    <span className={styles.rankBadge}>{idx + 1}</span>
                                                    <span className={styles.topName}>{item.name}</span>
                                                </div>
                                                <span className={styles.topQty} style={{ color: ranking.valueColor }}>
                                                    {ranking.formatValue(item)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className={styles.topFooter}>
                                        <Link 
                                            text="Mostrar top 10" 
                                            iconEnd="right-arrow-alt" 
                                            onClick={ranking.onShowAll} 
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div key={ranking.key} className={`${styles.card} ${styles.topCard}`}>
                                    <div className={styles.metodoHeader}>
                                        <span
                                            className={styles.iconSquircle}
                                            style={{ backgroundColor: ranking.bg, color: ranking.color }}
                                        >
                                            <i className={`bx bx-${ranking.icon}`} />
                                        </span>
                                        <h4 className={styles.metodoNombre}>{ranking.title}</h4>
                                    </div>
                                    <NoData
                                        icon={ranking.emptyIcon}
                                        title="Sin ventas registradas"
                                        detail={ranking.emptyDetail}
                                        transparent={true}
                                        minHeight="130px"
                                    />
                                </div>
                            )
                        ))}
                    </div>
                </div>
            </div>
        
        </div>
      
      </div>
      
      {!isLargeScreen && <MenuSide />}

      <Top10MasVendidos
          isOpen={isTop10Open}
          onClose={() => setIsTop10Open(false)}
          productos={topProductos}
      />

      <Top10MasVendidos
          isOpen={isTop10ClientesOpen}
          onClose={() => setIsTop10ClientesOpen(false)}
          title="Top 10 Mejores Clientes"
          mensaje="Clientes con mayor monto total comprado en el periodo seleccionado."
          emptyIcon="user"
          emptyDetail="No hay compras de clientes en este periodo"
          items={topClientes.slice(0, 10).map((cli, idx) => ({
              clave: `${idx + 1}. ${cli.name}`,
              valor: `Bs. ${formatPrecio(cli.total)}`,
              colorValor: '#6366f1'
          }))}
      />
    </>
  );
};

export default Balance;