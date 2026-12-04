import React, { useState } from 'react';
import { BoxIcon } from 'boxicons-react';
import ReceiptView from '../../../../components/views/ReceiptView';
import styles from './ViewInfo.module.css';
import EliminarRegistro from './EliminarRegistro';
import VerificarRegistro from './VerificarRegistro';
import AnularVerificacion from './AnularVerificacion';
import IngresarProduccion from './IngresarProduccion';
import CalculoPago from './CalculoPago';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import NoData from '../../../../components/common/widgets/NoData';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import ViewInfoMovimiento from '../../../registros-pedidos/movimientos/modals-alm/ViewInfo';
import { useToast } from '../../../../context/ToastContext';
import personalService from '../../../../services/personalService';
import reglasProduccionDamabravaService from '../../../../services/reglasProduccionDamabravaService';
import { seleccionarReglaParaProducto, calcularPagoProcesos } from '../../../../utils/reglasPagoHelper';

const IngresoRow = ({ ingreso, onClick }) => {
    const literalDate = useFechaLiteral(ingreso.fecha, true);
    const fechaFormateada = literalDate || (ingreso.fecha ? ingreso.fecha.split('T')[0] : '');

    const cantidad = ingreso.productos?.reduce((sum, p) => sum + Number(p.cantidad || 0), 0) || 0;

    return (
        <button
            type="button"
            className={styles.ingresoRow}
            onClick={() => onClick(ingreso)}
        >
            <div className={styles.ingresoIconWrap}>
                <BoxIcon name="package" className={styles.ingresoIcon} />
            </div>
            <div className={styles.ingresoBody}>
                <div className={styles.ingresoTop}>
                    <span className={styles.ingresoQty}>+{cantidad} ud</span>
                    {fechaFormateada && (
                        <span className={styles.ingresoDate}>• {fechaFormateada}</span>
                    )}
                </div>
                {ingreso.observaciones && (
                    <span className={styles.ingresoObs}>{ingreso.observaciones}</span>
                )}
            </div>
            <BoxIcon name="chevron-right" className={styles.ingresoChevron} />
        </button>
    );
};

const ViewInfo = ({ isOpen, onClose, registro, isMiProduccion = false, onEliminar, onVerificar, onAnular, onIngresar, showActions = false }) => {
    const { showDanger } = useToast();
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isVerificarOpen, setIsVerificarOpen] = useState(false);
    const [isAnularOpen, setIsAnularOpen] = useState(false);
    const [isIngresarOpen, setIsIngresarOpen] = useState(false);
    const [isCalculoPagoOpen, setIsCalculoPagoOpen] = useState(false);
    const [ingresos, setIngresos] = useState([]);
    const [ingresosCargados, setIngresosCargados] = useState(false);
    const [loadingIngresos, setLoadingIngresos] = useState(false);
    const [isViewMovimientoOpen, setIsViewMovimientoOpen] = useState(false);
    const [selectedMovimiento, setSelectedMovimiento] = useState(null);

    const [loadingPago, setLoadingPago] = useState(false);
    const [resultadoPago, setResultadoPago] = useState(null);
    const [reglaAplicada, setReglaAplicada] = useState(null);

    const rawFechaStr = registro?.fecha || '';
    const fechaStr = rawFechaStr ? rawFechaStr.slice(0, 10) : '';
    const hookFechaLiteral = useFechaLiteral(fechaStr, false, true);

    const loadIngresos = async () => {
        if (!registro?.id || registro?.estado === 'pendiente') return;
        setLoadingIngresos(true);
        try {
            const response = await movimientosAlmacenService.getByProduccionDamabrava(registro.id);
            if (response.success) {
                const activos = (response.data || []).filter((mov) => mov.estado !== 'anulado');
                const sorted = activos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
                setIngresos(sorted);
                setIngresosCargados(true);
            } else {
                showDanger('Error', response.message || 'Error al obtener los ingresos');
            }
        } catch (error) {
            console.error('Error al cargar ingresos:', error);
            showDanger('Error', 'Error al cargar los movimientos de ingreso');
        } finally {
            setLoadingIngresos(false);
        }
    };

    React.useEffect(() => {
        if (isOpen && registro && registro.estado !== 'pendiente') {
            loadIngresos();
        } else {
            setIngresos([]);
            setIngresosCargados(false);
        }
    }, [isOpen, registro?.id, registro?.estado]);

    const cantidadReal = ingresosCargados
        ? ingresos.reduce((t, ing) => t + (ing.productos?.reduce((s, p) => s + Number(p.cantidad || 0), 0) || 0), 0)
        : (registro?.cantidad_ingresada || 0);

    let estadoReal = registro?.estado;
    if (ingresosCargados && registro?.estado && registro.estado !== 'pendiente') {
        if (cantidadReal >= (registro.cantidad_verificada || 0) && cantidadReal > 0) {
            estadoReal = 'Ingresado';
        } else {
            estadoReal = 'verificado';
        }
    }

    React.useEffect(() => {
        if (ingresosCargados && !loadingIngresos && registro) {
            if (estadoReal !== registro.estado || cantidadReal !== registro.cantidad_ingresada) {
                if (onIngresar) {
                    onIngresar({
                        ...registro,
                        estado: estadoReal,
                        cantidad_ingresada: cantidadReal
                    });
                }
            }
        }
    }, [estadoReal, cantidadReal, ingresosCargados, loadingIngresos, registro, onIngresar]);

    if (!registro) return null;

    const fechaLiteral = hookFechaLiteral || (rawFechaStr ? new Date(rawFechaStr).toLocaleDateString() : '');
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    const rawFechaVencimientoStr = registro?.vencimiento || '';
    const formatMesAnio = (v) => {
        if (!v) return '';
        const base = String(v).split('T')[0];
        const [y, m] = base.split('-');
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const nombreMes = meses[(parseInt(m, 10) || 1) - 1] || '';
        return `${nombreMes} ${y}`;
    };
    const fechaVencimiento = formatMesAnio(rawFechaVencimientoStr);

    const title = registro.producto_almacen?.name || 'Sin producto';
    const responsableNombre = registro.user?.name || registro.personal?.name || '';
    const procesoLabel = registro.proceso === 'cernido'
        ? 'Cernido'
        : registro.proceso === 'seleccionado'
            ? 'Seleccionado'
            : registro.proceso === 'ninguno'
                ? 'Ninguno'
                : (registro.proceso || '--');

    const handleRegistroEliminado = (id) => {
        setIsEliminarOpen(false);
        onClose();
        if (onEliminar) onEliminar(id);
    };

    const handleRegistroVerificado = (registroActualizado) => {
        setIsVerificarOpen(false);
        if (onVerificar) onVerificar(registroActualizado);
    };

    const handleRegistroAnulado = (registroActualizado) => {
        setIsAnularOpen(false);
        if (onAnular) onAnular(registroActualizado);
    };

    const handleRegistroIngresado = (registroActualizado) => {
        setIsIngresarOpen(false);
        loadIngresos();
        if (onIngresar) onIngresar(registroActualizado);
    };

    const handleViewMovimiento = (movimiento) => {
        setSelectedMovimiento(movimiento);
        setIsViewMovimientoOpen(true);
    };

    const handleCalcularPago = async () => {
        setLoadingPago(true);
        try {
            const permisoResponse = await personalService.canViewSensitiveInfo();
            if (!permisoResponse.success || !permisoResponse.data?.allowed) {
                showDanger('Error', 'No tienes permisos para ver información financiera');
                return;
            }

            const reglasRes = await reglasProduccionDamabravaService.getAll();
            if (!reglasRes.success) {
                showDanger('Error', 'No se pudieron cargar las reglas de pago');
                return;
            }

            const reglas = reglasRes.data || [];
            if (reglas.length === 0) {
                showDanger('Error', 'No hay reglas configuradas para calcular el pago.');
                return;
            }

            const detalle = registro?.producto_almacen;
            if (!detalle) {
                showDanger('Error', 'No se encontró la información del producto.');
                return;
            }

            const regla = seleccionarReglaParaProducto(reglas, registro, detalle);

            if (!regla) {
                showDanger('Error', 'No existe una regla especial o general para realizar el cálculo de este registro.');
                return;
            }

            const usarCantidadVerificada = ['verificado', 'Ingresado'].includes(registro?.estado);
            const cantidadBase = usarCantidadVerificada
                ? Number(registro?.cantidad_verificada)
                : Number(registro?.terminados);

            if (!cantidadBase || cantidadBase <= 0) {
                showDanger('Error', usarCantidadVerificada
                    ? 'La cantidad verificada debe ser mayor a cero para calcular el pago.'
                    : 'La cantidad de terminados debe ser mayor a cero para calcular el pago.');
                return;
            }

            const resultado = calcularPagoProcesos({
                regla,
                terminados: cantidadBase,
                productoDetalle: detalle,
                proceso: registro?.proceso
            });

            setReglaAplicada(regla);
            setResultadoPago({
                cantidad: cantidadBase,
                cantidadLabel: usarCantidadVerificada ? 'Cantidad verificada' : 'Terminados',
                ...resultado
            });
            setIsCalculoPagoOpen(true);
        } catch (error) {
            console.error('Error calculando pago:', error);
            showDanger('Error', error.message || 'No se pudo calcular el pago.');
        } finally {
            setLoadingPago(false);
        }
    };

    const statusType = estadoReal === 'pendiente' ? 'error' : estadoReal === 'verificado' ? 'success' : 'info';
    const statusText = estadoReal === 'pendiente'
        ? 'Pendiente'
        : estadoReal === 'verificado'
            ? 'Verificado'
            : estadoReal === 'Ingresado'
                ? 'Ingresado'
                : (estadoReal || 'Desconocido');
    const heroIcon = estadoReal === 'pendiente' ? 'time-five' : 'check';

    const cantidadPrincipal = estadoReal !== 'pendiente'
        ? (registro.cantidad_verificada || 0)
        : (registro.terminados || 0);

    const detailsContent = (
        <>
            <ColumnInfo
                title="Detalles"
                noScroll={true}
                items={[
                    responsableNombre && {
                        clave: 'Responsable',
                        valor: responsableNombre
                    },
                    registro.microondas && {
                        clave: 'Microondas',
                        valor: `${registro.microondas} seg`
                    },
                    fechaVencimiento && {
                        clave: 'Vencimiento',
                        valor: fechaVencimiento
                    },
                    (estadoReal !== 'pendiente') && {
                        clave: 'Terminados',
                        valor: `${registro.terminados || 0} ud`
                    },
                    (estadoReal !== 'pendiente') && {
                        clave: 'Ingresados',
                        valor: `${cantidadReal} ud`
                    },
                    registro.observaciones && {
                        clave: 'Observaciones',
                        valor: registro.observaciones,
                        column: true
                    }
                ].filter(Boolean)}
            />

            {estadoReal !== 'pendiente' && (
                <div className={styles.historySection}>
                    <div className={styles.historyHeader}>
                        <p className={styles.historyTitle}>Historial de Ingresos</p>
                        {!loadingIngresos && ingresos.length > 0 && (
                            <span className={styles.historyCount}>{ingresos.length}</span>
                        )}
                    </div>
                    {loadingIngresos ? (
                        <div className={styles.historyList}>
                            <NoData
                                icon="loader-alt"
                                title="Cargando ingresos..."
                                detail="Obteniendo el historial"
                                transparent={true}
                                minHeight="100px"
                            />
                        </div>
                    ) : ingresos.length > 0 ? (
                        <div className={styles.historyList}>
                            {ingresos.map((ingreso) => (
                                <IngresoRow
                                    key={ingreso.id}
                                    ingreso={ingreso}
                                    onClick={handleViewMovimiento}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className={styles.historyList}>
                            <NoData
                                icon="history"
                                title="Sin Ingresos"
                                detail="No hay movimientos registrados"
                                transparent={true}
                                minHeight="100px"
                            />
                        </div>
                    )}
                </div>
            )}
        </>
    );

    const puedeIngresar = (estadoReal === 'verificado' || estadoReal === 'Ingresado') && cantidadReal < (registro.cantidad_verificada || 0);
    const puedeAnular = estadoReal === 'verificado' && cantidadReal === 0;
    const soloCalcularPago = (estadoReal === 'verificado' || estadoReal === 'Ingresado') && !puedeIngresar && !puedeAnular;

    let primaryButtonLabel;
    let primaryButtonIcon;
    let onPrimaryClick;

    if (!isMiProduccion) {
        if (estadoReal === 'pendiente') {
            primaryButtonLabel = 'VERIFICAR';
            primaryButtonIcon = 'check-square';
            onPrimaryClick = () => setIsVerificarOpen(true);
        } else if (puedeIngresar) {
            primaryButtonLabel = 'INGRESAR PRODUCCIÓN';
            primaryButtonIcon = 'plus';
            onPrimaryClick = () => setIsIngresarOpen(true);
        } else if (soloCalcularPago) {
            primaryButtonLabel = 'CALCULAR PAGO';
            primaryButtonIcon = 'calculator';
            onPrimaryClick = handleCalcularPago;
        }
    }

    const menuOptions = !isMiProduccion
        ? [
            estadoReal === 'pendiente' && {
                label: 'Eliminar',
                icon: 'trash',
                onClick: () => setIsEliminarOpen(true)
            },
            ((estadoReal === 'verificado' || estadoReal === 'Ingresado') && !soloCalcularPago) && {
                label: 'Calcular pago',
                icon: 'calculator',
                disabled: loadingPago,
                onClick: handleCalcularPago
            },
            puedeAnular && {
                label: 'Anular',
                icon: 'block',
                onClick: () => setIsAnularOpen(true)
            }
        ].filter(Boolean)
        : [];

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isEliminarOpen && !isVerificarOpen && !isAnularOpen && !isIngresarOpen && !isViewMovimientoOpen && !isCalculoPagoOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                statusText={statusText}
                statusType={statusType}
                icon={heroIcon}
                title={title}
                subtitle={subtitleFormatted}
                totalLabel={estadoReal !== 'pendiente' ? 'CANTIDAD VERIFICADA' : 'TERMINADOS'}
                totalValue={`${cantidadPrincipal} ud`}
                badgeLabel={procesoLabel}
                badgeIcon="cog"
                receiptIdLabel={registro.lote ? 'Nro. de Lote' : (responsableNombre ? 'Responsable' : undefined)}
                receiptId={registro.lote ? String(registro.lote) : (responsableNombre || undefined)}
                copyable={false}
                detailsTitle="Ver detalles e ingresos"
                detailsIcon="info-circle"
                detailsModalTitle="Detalles e ingresos"
                detailsDisabled={loadingIngresos}
                detailsContent={detailsContent}
                mobileDetailsContent={detailsContent}
                primaryButtonLabel={primaryButtonLabel}
                primaryButtonIcon={primaryButtonIcon}
                primaryButtonLoading={soloCalcularPago ? loadingPago : false}
                onPrimaryClick={onPrimaryClick}
                downloadIcon={null}
                showIconActions={!isMiProduccion && menuOptions.length > 0}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingPago}
                showActions={showActions}
            />

            <EliminarRegistro
                isOpen={isEliminarOpen}
                onClose={() => setIsEliminarOpen(false)}
                registro={registro}
                onEliminar={handleRegistroEliminado}
            />

            <VerificarRegistro
                isOpen={isVerificarOpen}
                onClose={() => setIsVerificarOpen(false)}
                registro={registro}
                onVerificar={handleRegistroVerificado}
            />

            <AnularVerificacion
                isOpen={isAnularOpen}
                onClose={() => setIsAnularOpen(false)}
                registro={registro}
                onAnular={handleRegistroAnulado}
            />

            <IngresarProduccion
                isOpen={isIngresarOpen}
                onClose={() => setIsIngresarOpen(false)}
                registro={registro}
                onIngresar={handleRegistroIngresado}
            />

            {isViewMovimientoOpen && selectedMovimiento && (
                <ViewInfoMovimiento
                    isOpen={isViewMovimientoOpen}
                    onClose={() => {
                        setIsViewMovimientoOpen(false);
                        loadIngresos();
                    }}
                    movimiento={selectedMovimiento}
                    showActions={true}
                    onAnular={(updatedMovimiento) => {
                        setSelectedMovimiento({ ...updatedMovimiento, estado: 'anulado' });
                        loadIngresos();
                    }}
                    onActualizar={(updatedMovimiento) => {
                        setSelectedMovimiento((prev) => (prev ? { ...prev, ...updatedMovimiento } : updatedMovimiento));
                    }}
                    onEliminar={() => {
                        setIsViewMovimientoOpen(false);
                        loadIngresos();
                    }}
                />
            )}

            <CalculoPago
                isOpen={isCalculoPagoOpen}
                onClose={() => setIsCalculoPagoOpen(false)}
                resultadoPago={resultadoPago}
                reglaAplicada={reglaAplicada}
            />
        </>
    );
};

export default ViewInfo;
