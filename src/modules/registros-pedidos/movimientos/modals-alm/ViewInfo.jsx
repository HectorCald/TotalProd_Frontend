import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReceiptView from '../../../../components/views/ReceiptView';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import Skeleton from '../../../../components/common/widgets/Skeleton';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFormatNumberPrice from '../../../../hooks/useFormatNumberPrice';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import { useToast } from '../../../../context/ToastContext';
import gastosService from '../../../../services/gastosService';
import deudasService from '../../../../services/deudasService';
import pedidosAlmacenService from '../../../../services/pedidosAlmacenService';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import EliminarMovimiento from '../modals/EliminarMovimiento';
import AnularMovimiento from '../modals/AnularMovimiento';
import EditarMovimiento from '../modals/EditarMovimiento';
import ProductosMovimiento from '../modals/ProductosMovimiento';
import ViewInfoPago from '../../../finanzas/pagos/modals/ViewInfo';
import ViewInfoPedido from '../../pedidos/modals/ViewInfo';
import ViewInfoDeuda from '../../../finanzas/deudas/modals/ViewInfo';
import DescargarDatos from '../../../../components/ui/DescargarDatos';
import SeleccionarUbicacionModal from '../../../principal/ruta-comercial/modals/SeleccionarUbicacionModal';

const hasValidUbicacion = (loc) => {
    if (!loc) return false;
    if (typeof loc === 'object') {
        const lat = Number(loc.x ?? loc.lat);
        const lng = Number(loc.y ?? loc.lng);
        return (
            (loc.x !== undefined || loc.lat !== undefined) &&
            (loc.y !== undefined || loc.lng !== undefined) &&
            !Number.isNaN(lat) &&
            !Number.isNaN(lng)
        );
    }
    const clean = String(loc).trim();
    if (!clean || clean === 'null' || clean === 'undefined') return false;
    const parts = clean.replace(/[()]/g, '').split(',').map((p) => Number(p.trim()));
    return parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1]);
};

const normalizeMetodoPagoKey = (metodoPago) => {
    if (!metodoPago) return '';
    return String(metodoPago)
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
};

const formatMetodoPagoLabel = (metodoPago) => {
    if (!metodoPago) return '';
    const key = normalizeMetodoPagoKey(metodoPago);
    const map = {
        qr: 'QR',
        transferencia: 'Transferencia bancaria',
        tarjeta: 'Tarjeta',
        efectivo: 'Efectivo',
        credito: 'Crédito'
    };
    return map[key] || (metodoPago.charAt(0).toUpperCase() + metodoPago.slice(1).toLowerCase());
};

const getMetodoPagoIcon = (metodoPago, tipoMovimiento) => {
    const key = normalizeMetodoPagoKey(metodoPago);
    const iconMap = {
        qr: 'qr',
        transferencia: 'credit-card',
        tarjeta: 'credit-card',
        efectivo: 'money',
        credito: 'wallet'
    };
    if (iconMap[key]) return iconMap[key];
    return tipoMovimiento === 'transferencia' ? 'transfer' : 'wallet';
};

const ViewInfo = ({ isOpen, onClose, movimiento: propsMovimiento, onEliminar, onAnular, onActualizar, showActions = false }) => {
    const { formatPrice } = useFormatNumber();
    const { calculateSubtotal, calculateSpecialPrice } = useFormatNumberPrice();
    const { showDanger, showSuccess } = useToast();
    const navigate = useNavigate();

    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isAnularOpen, setIsAnularOpen] = useState(false);
    const [isEditarOpen, setIsEditarOpen] = useState(false);
    const [isProductosOpen, setIsProductosOpen] = useState(false);
    const [isDescargaOpen, setIsDescargaOpen] = useState(false);
    const [isUbicacionOpen, setIsUbicacionOpen] = useState(false);

    const [isPagoViewOpen, setIsPagoViewOpen] = useState(false);
    const [selectedPago, setSelectedPago] = useState(null);
    const [loadingPago, setLoadingPago] = useState(false);

    const [isDeudaViewOpen, setIsDeudaViewOpen] = useState(false);
    const [selectedDeuda, setSelectedDeuda] = useState(null);
    const [loadingDeuda, setLoadingDeuda] = useState(false);

    const [isPedidoViewOpen, setIsPedidoViewOpen] = useState(false);
    const [selectedPedido, setSelectedPedido] = useState(null);
    const [loadingPedido, setLoadingPedido] = useState(false);

    const [hideGastos, setHideGastos] = useState(false);
    const [hideDeudas, setHideDeudas] = useState(false);

    const [fullMovimiento, setFullMovimiento] = useState(null);
    const [editedMovimiento, setEditedMovimiento] = useState(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    React.useEffect(() => {
        if (!isOpen) {
            setEditedMovimiento(null);
            setIsEditarOpen(false);
        }
    }, [isOpen]);

    React.useEffect(() => {
        setEditedMovimiento((prev) => (prev && prev.id === propsMovimiento?.id ? prev : null));
    }, [propsMovimiento?.id]);

    React.useEffect(() => {
        if (isOpen && propsMovimiento && !propsMovimiento.product) {
            if (fullMovimiento && fullMovimiento.id === propsMovimiento.id) {
                return;
            }

            setFullMovimiento(null);
            setIsLoadingDetails(true);

            movimientosAlmacenService.getRelations(propsMovimiento.id, propsMovimiento.sucu_id)
                .then((res) => {
                    if (res && res.success) {
                        setFullMovimiento({ id: propsMovimiento.id, ...res.data });
                    } else {
                        showDanger(null, 'No se pudieron cargar los detalles del movimiento');
                    }
                })
                .catch(() => {
                    showDanger(null, 'Error de red al cargar detalles');
                })
                .finally(() => {
                    setIsLoadingDetails(false);
                });
        }
    }, [isOpen, propsMovimiento, fullMovimiento, showDanger]);

    React.useEffect(() => {
        if (isOpen) {
            setHideGastos(false);
            setHideDeudas(false);
        }
    }, [isOpen, propsMovimiento]);

    const baseMovimiento = propsMovimiento?.product
        ? propsMovimiento
        : fullMovimiento
            ? { ...propsMovimiento, ...fullMovimiento }
            : propsMovimiento;
    const movimiento = editedMovimiento && baseMovimiento && editedMovimiento.id === baseMovimiento.id
        ? { ...baseMovimiento, ...editedMovimiento }
        : baseMovimiento;

    const rawFechaStr = movimiento?.fecha || movimiento?.date || movimiento?.created_at || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || rawFechaStr;
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    if (!movimiento) return null;

    const handleVerPago = async () => {
        const pagoId = Array.isArray(movimiento.gastos) ? movimiento.gastos[0]?.id : movimiento.gastos?.id;
        if (!pagoId) return;

        setLoadingPago(true);
        try {
            const res = await gastosService.getById(pagoId);
            if (res.success) {
                setSelectedPago(res.data);
                setIsPagoViewOpen(true);
            } else {
                setHideGastos(true);
                showDanger(null, 'El pago fue eliminado o no existe. Actualizando vista...');
            }
        } catch {
            setHideGastos(true);
            showDanger(null, 'El pago fue eliminado o no existe. Actualizando vista...');
        } finally {
            setLoadingPago(false);
        }
    };

    const handleVerDeuda = async () => {
        const deudaId = Array.isArray(movimiento.deudas) ? movimiento.deudas[0]?.id : movimiento.deudas?.id;
        if (!deudaId) return;

        setLoadingDeuda(true);
        try {
            const res = await deudasService.getById(deudaId);
            if (res.success) {
                setSelectedDeuda(res.data);
                setIsDeudaViewOpen(true);
            } else {
                setHideDeudas(true);
                showDanger(null, 'La deuda fue eliminada o no existe. Actualizando vista...');
            }
        } catch {
            setHideDeudas(true);
            showDanger(null, 'La deuda fue eliminada o no existe. Actualizando vista...');
        } finally {
            setLoadingDeuda(false);
        }
    };

    const handleVerPedido = async () => {
        let pedidoId = null;
        if (movimiento.pedidos_entrada && Array.isArray(movimiento.pedidos_entrada) && movimiento.pedidos_entrada.length > 0) {
            pedidoId = movimiento.pedidos_entrada[0].id;
        } else if (movimiento.pedidos_salida && Array.isArray(movimiento.pedidos_salida) && movimiento.pedidos_salida.length > 0) {
            pedidoId = movimiento.pedidos_salida[0].id;
        } else if (movimiento.pedidos_entrada?.id) {
            pedidoId = movimiento.pedidos_entrada.id;
        } else if (movimiento.pedidos_salida?.id) {
            pedidoId = movimiento.pedidos_salida.id;
        }

        if (!pedidoId) return;

        setLoadingPedido(true);
        try {
            const res = await pedidosAlmacenService.getById(pedidoId);
            if (res.success) {
                setSelectedPedido(res.data);
                setIsPedidoViewOpen(true);
            } else {
                showDanger(null, 'No se pudo obtener el pedido: ' + (res.message || ''));
            }
        } catch {
            showDanger(null, 'Error de conexión al obtener el pedido');
        } finally {
            setLoadingPedido(false);
        }
    };

    const handleMovimientoEliminado = (id) => {
        onClose();
        if (onEliminar) onEliminar(id);
    };

    const handleMovimientoAnulado = (updatedMovimiento) => {
        if (onAnular) onAnular(updatedMovimiento);
    };

    const handleMovimientoActualizado = (updatedData) => {
        if (!updatedData || !movimiento) return;
        const mergedData = { ...movimiento, ...updatedData };
        setEditedMovimiento((prev) => ({ ...(prev || {}), id: movimiento.id, ...updatedData }));
        setFullMovimiento((prev) => (prev && prev.id === movimiento.id ? { ...prev, ...updatedData } : prev));
        if (onActualizar) onActualizar(mergedData);
    };

    const handleCopiarMovimiento = () => {
        const ventaData = {
            prices_types_id: movimiento.prices_types_id || movimiento.precio?.id,
            modalidad: movimiento.agrupado ? 'grupos' : 'unidades',
            productos_lista: (movimiento.productos || []).map((p) => {
                const grup = parseFloat(p.producto?.grup || p.grup) || 0;
                const cantidadUD = parseFloat(p.cantidad || p.pivot?.cantidad) || 1;
                const esPorGrupo = movimiento.agrupado && grup > 0;
                return {
                    id: p.producto?.id || p.producto_almacen_id || p.products_id || p.id,
                    cantidad: esPorGrupo ? Math.floor(cantidadUD / grup) : cantidadUD
                };
            }),
            cliente_id: movimiento.cliente_id || movimiento.clients_id || movimiento.cliente?.id || movimiento.suppliers_id || movimiento.proveedor?.id,
            descuento: parseFloat(movimiento.descuento) || 0,
            aumento: parseFloat(movimiento.aumento) || 0,
            porcentaje: !!movimiento.porcentaje,
            metodo_pago: movimiento.metodo_pago,
            concepto: movimiento.concepto,
            fecha: movimiento.fecha || movimiento.date || movimiento.created_at || new Date().toISOString()
        };
        localStorage.removeItem('ventaEnProgreso');
        localStorage.removeItem('entradaEnProgreso');
        sessionStorage.setItem('movimientoParaCopiar', JSON.stringify(ventaData));
        onClose();
        navigate('/almacen/salidas/copia');
    };

    let clienteProveedorNombre = '';
    let esProveedor = false;
    if (movimiento.type === 'transferencia') {
        clienteProveedorNombre = movimiento.cliente?.name || '';
    } else if (movimiento.type === 'entrada') {
        clienteProveedorNombre = movimiento.proveedor?.name || '';
        esProveedor = true;
    } else {
        clienteProveedorNombre = movimiento.cliente?.name || '';
    }

    const observaciones = movimiento.observaciones || movimiento.observations || movimiento.detalle || '';

    let title = '';
    if (movimiento.type === 'transferencia') {
        if (movimiento.concepto && movimiento.concepto.trim() !== '') {
            title = movimiento.concepto;
        } else {
            const origen = movimiento.sucursal_origen?.name || movimiento.sucursal?.name || 'Origen';
            const destino = movimiento.sucursal_destino?.name || 'Destino';
            title = `${origen} > ${destino}`;
        }
    } else if (movimiento.concepto && movimiento.concepto.trim() !== '') {
        title = movimiento.concepto;
    } else {
        const clienteNombre = movimiento.type === 'entrada'
            ? (movimiento.proveedor?.name || null)
            : (movimiento.cliente?.name || null);
        if (clienteNombre) {
            title = clienteNombre;
        } else if (movimiento.productos && movimiento.productos.length === 1) {
            title = movimiento.productos[0]?.producto?.name || (movimiento.type === 'entrada' ? 'Entrada rapida' : 'Venta rapida');
        } else {
            title = movimiento.type === 'entrada' ? 'Entrada rapida' : 'Venta rapida';
        }
    }

    // Cálculos financieros
    let subtotalNum = 0;
    if (movimiento.productos && movimiento.productos.length > 0) {
        subtotalNum = movimiento.productos.reduce((sum, p) => {
            const cant = p.cantidad || p.pivot?.cantidad;
            const prec = p.precio_unitario || p.pivot?.precio_unitario || p.precio || p.pivot?.precio;
            return sum + calculateSubtotal(cant, prec, p.producto?.grup, movimiento?.agrupado, movimiento?.type === 'salida' || movimiento?.tipo === 'salida');
        }, 0);
    } else if (movimiento.subtotal !== undefined && movimiento.subtotal !== null) {
        subtotalNum = parseFloat(movimiento.subtotal) || 0;
    }
    subtotalNum = Math.round(subtotalNum * 10) / 10;

    const descValNum = parseFloat(movimiento.descuento) || 0;
    const aumValNum = parseFloat(movimiento.aumento) || 0;
    const esPorcentaje = movimiento.porcentaje;

    const dateStr = movimiento.fecha ? (movimiento.fecha.split('T')[0] || movimiento.fecha.substring(0, 10)) : '';
    const isLegacyPercentage = esPorcentaje && dateStr && dateStr <= '2026-07-20';

    const descCalculadoNum = esPorcentaje
        ? (isLegacyPercentage ? descValNum : (subtotalNum * descValNum / 100))
        : descValNum;
    const aumCalculadoNum = esPorcentaje
        ? (isLegacyPercentage ? aumValNum : (subtotalNum * aumValNum / 100))
        : aumValNum;

    const totalFinalNum = (movimiento.total !== undefined && movimiento.total !== null)
        ? (parseFloat(movimiento.total) || 0)
        : (propsMovimiento?.total !== undefined && propsMovimiento?.total !== null)
            ? (parseFloat(propsMovimiento.total) || 0)
            : (subtotalNum - descCalculadoNum + aumCalculadoNum);

    const financeItems = [
        {
            clave: 'Subtotal',
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `Bs. ${formatPrice(subtotalNum)}`
        }
    ];
    if (descValNum > 0) {
        const descPerc = esPorcentaje
            ? (isLegacyPercentage && subtotalNum > 0 ? (descValNum / subtotalNum) * 100 : descValNum)
            : (subtotalNum > 0 ? (descValNum / subtotalNum) * 100 : 0);
        financeItems.push({
            clave: `Descuento ${esPorcentaje ? `(${formatPrice(descPerc)}%)` : '(Bs.)'}`,
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `- Bs. ${formatPrice(descCalculadoNum)}`,
            colorValor: 'var(--error-color)'
        });
    }
    if (aumValNum > 0) {
        const aumPerc = esPorcentaje
            ? (isLegacyPercentage && subtotalNum > 0 ? (aumValNum / subtotalNum) * 100 : aumValNum)
            : (subtotalNum > 0 ? (aumValNum / subtotalNum) * 100 : 0);
        financeItems.push({
            clave: `Aumento ${esPorcentaje ? `(${formatPrice(aumPerc)}%)` : '(Bs.)'}`,
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `+ Bs. ${formatPrice(aumCalculadoNum)}`,
            colorValor: 'var(--success-color)'
        });
    }
    if (movimiento.type === 'salida') {
        let costoTotal = 0;
        (movimiento.productos || []).forEach((p) => {
            const cant = parseFloat(p.pivot?.cantidad ?? p.cantidad ?? 0);
            const costoUnit = parseFloat(p.producto?.costo_produccion ?? 0);
            costoTotal += costoUnit * cant;
        });
        const gananciaNeta = totalFinalNum - costoTotal;
        financeItems.push({
            clave: 'Ganancia Neta',
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `Bs. ${formatPrice(gananciaNeta)}`,
            colorValor: gananciaNeta >= 0 ? 'var(--success-color)' : 'var(--error-color)'
        });
    }

    const informacionSuperiorDescarga = {
        'Fecha': fechaLiteral,
        'Cliente': clienteProveedorNombre || 'Cliente ocasional',
        'Método de pago': movimiento?.metodo_pago || ''
    };

    if (movimiento?.codigo) informacionSuperiorDescarga['Código'] = movimiento.codigo;
    if (movimiento?.agrupado !== undefined && movimiento?.agrupado !== null) {
        informacionSuperiorDescarga['Modalidad'] = movimiento.agrupado ? 'Grupos' : 'Unidades';
    }
    if (movimiento?.precio?.name) {
        informacionSuperiorDescarga['Tipo de Precio'] = movimiento.precio.name;
    }
    if (movimiento?.concepto) informacionSuperiorDescarga['Concepto'] = movimiento.concepto;
    if (observaciones) informacionSuperiorDescarga['Observaciones'] = observaciones;

    informacionSuperiorDescarga['Subtotal'] = `Bs. ${formatPrice(subtotalNum)}`;
    if (descValNum > 0) informacionSuperiorDescarga['Descuento'] = `Bs. ${formatPrice(descCalculadoNum)}`;
    if (aumValNum > 0) informacionSuperiorDescarga['Aumento'] = `Bs. ${formatPrice(aumCalculadoNum)}`;
    informacionSuperiorDescarga['Total'] = `Bs. ${formatPrice(totalFinalNum)}`;

    const tablaHeadersDescarga = ['Producto', 'Cantidad', 'Precio Unitario', 'Subtotal'];
    const tablaValoresDescarga = (movimiento?.productos || []).map((p) => {
        const cant = Number(p.pivot?.cantidad ?? p.cantidad ?? 0);
        const prec = p.pivot?.precio_unitario ?? p.precio_unitario ?? p.pivot?.precio ?? p.precio ?? 0;
        const name = p.name || p.producto?.name || 'Desconocido';
        const code = p.type_measure?.code || p.producto?.type_measure?.code || '';

        const grup = Number(p.producto?.grup ?? p.grup ?? 0);
        const esAgrupado = movimiento?.agrupado && grup > 0;
        const esVenta = movimiento?.type === 'salida' || movimiento?.tipo === 'salida';

        let cantidadStr = `${cant}`;
        const precioDescarga = calculateSpecialPrice(prec, grup, esAgrupado, esVenta);
        const subt = calculateSubtotal(cant, prec, grup, movimiento?.agrupado, esVenta);

        if (esAgrupado) {
            const cantEnGrupos = cant / grup;
            cantidadStr = Number.isInteger(cantEnGrupos) ? cantEnGrupos.toString() : cantEnGrupos.toFixed(2);
        } else {
            cantidadStr = `${cant} ${code}`.trim();
        }

        return [
            name,
            cantidadStr,
            `Bs. ${formatPrice(precioDescarga)}`,
            `Bs. ${formatPrice(subt)}`
        ];
    });

    const handleDescargarVenta = () => {
        setIsDescargaOpen(true);
    };

    const tieneUbicacion = hasValidUbicacion(movimiento?.ubicacion);
    const hasGastos = movimiento.gastos && (Array.isArray(movimiento.gastos) ? movimiento.gastos.length > 0 : Object.keys(movimiento.gastos).length > 0) && !hideGastos;
    const hasDeuda = movimiento?.deudas && (Array.isArray(movimiento.deudas) ? movimiento.deudas.length > 0 : Object.keys(movimiento.deudas).length > 0) && !hideDeudas;
    const hasPedido = (movimiento?.pedidos_entrada && (Array.isArray(movimiento.pedidos_entrada) ? movimiento.pedidos_entrada.length > 0 : Object.keys(movimiento.pedidos_entrada).length > 0))
        || (movimiento?.pedidos_salida && (Array.isArray(movimiento.pedidos_salida) ? movimiento.pedidos_salida.length > 0 : Object.keys(movimiento.pedidos_salida).length > 0));

    const isAnulado = movimiento.estado === 'anulado';
    const tipoLabel = movimiento.type === 'entrada' ? 'Entrada' : movimiento.type === 'transferencia' ? 'Transferencia' : 'Salida';
    const totalLabel = movimiento.type === 'entrada'
        ? 'TOTAL PAGADO'
        : movimiento.type === 'transferencia'
            ? 'TOTAL TRANSFERIDO'
            : 'TOTAL COBRADO';

    const receiptCode = movimiento.codigo
        ? (String(movimiento.codigo).startsWith('#') ? movimiento.codigo : `#${movimiento.codigo}`)
        : (movimiento.numero_orden ? `#${movimiento.numero_orden}` : `#MOV-${movimiento.id}`);

    const metodoPagoLabel = movimiento.metodo_pago ? formatMetodoPagoLabel(movimiento.metodo_pago) : tipoLabel;
    const metodoPagoIcon = getMetodoPagoIcon(movimiento.metodo_pago, movimiento.type);

    const generalInfoItems = [
        movimiento.numero_orden && {
            clave: 'Nº de Orden',
            valor: `#${movimiento.numero_orden}`
        },
        (movimiento.agrupado !== undefined && movimiento.agrupado !== null) && {
            clave: 'Modalidad',
            valor: movimiento.agrupado ? 'Grupos' : 'Unidades'
        },
        clienteProveedorNombre && {
            clave: esProveedor ? 'Proveedor' : 'Cliente',
            valor: clienteProveedorNombre
        },
        (esProveedor && movimiento.cliente?.name) && {
            clave: 'Cliente',
            valor: movimiento.cliente.name
        },
        movimiento.precio?.name && {
            clave: 'Tipo de Precio',
            valor: movimiento.precio.name
        },
        observaciones && {
            clave: 'Observaciones',
            valor: observaciones,
            column: true
        }
    ].filter(Boolean);

    const renderDetailsColumns = (showGeneralTitle = false) => (
        <>
            <ColumnInfo
                title={showGeneralTitle ? 'Información general' : undefined}
                noScroll={true}
                items={generalInfoItems}
            />

            <ColumnInfo
                title="Finanzas"
                items={financeItems}
                finance={true}
                financeTotal={`Bs. ${formatPrice(totalFinalNum)}`}
                noScroll={true}
            />
        </>
    );

    const detailsContent = renderDetailsColumns(false);
    const mobileDetailsContent = renderDetailsColumns(true);

    const menuOptions = [
        (!movimiento.product && !isAnulado) && {
            label: 'Editar',
            icon: 'edit',
            onClick: () => setIsEditarOpen(true)
        },
        hasGastos && {
            label: 'Ver Pago',
            icon: 'wallet',
            onClick: handleVerPago,
            loading: loadingPago
        },
        hasDeuda && {
            label: 'Ver Deuda',
            icon: 'credit-card',
            onClick: handleVerDeuda,
            loading: loadingDeuda
        },
        hasPedido && {
            label: 'Ver Pedido',
            icon: 'package',
            onClick: handleVerPedido,
            loading: loadingPedido
        },
        movimiento.type !== 'entrada' && {
            label: 'Copiar',
            icon: 'copy',
            onClick: handleCopiarMovimiento
        },
        !isAnulado
            ? {
                label: 'Anular',
                icon: 'block',
                onClick: () => setIsAnularOpen(true)
            }
            : {
                label: 'Eliminar',
                icon: 'trash',
                onClick: () => setIsEliminarOpen(true)
            }
    ].filter(Boolean);

    const leftIconActions = tieneUbicacion
        ? [
            {
                iconName: 'map',
                tooltip: 'Ver Ubicación de venta',
                tooltipAlign: 'start',
                disabled: isLoadingDetails,
                onClick: () => setIsUbicacionOpen(true)
            }
        ]
        : [];

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isPagoViewOpen && !isDeudaViewOpen && !isPedidoViewOpen && !isProductosOpen && !isAnularOpen && !isEliminarOpen && !isDescargaOpen && !isUbicacionOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                loading={isLoadingDetails && propsMovimiento?.total === undefined}
                statusText={isAnulado ? 'Anulado' : 'Finalizado'}
                statusType={isAnulado ? 'error' : 'info'}
                icon={isAnulado ? 'x' : 'check'}
                title={title}
                subtitle={subtitleFormatted}
                totalLabel={totalLabel}
                totalValue={`Bs. ${formatPrice(totalFinalNum)}`}
                badgeLabel={metodoPagoLabel}
                badgeIcon={metodoPagoIcon}
                receiptIdLabel="ID de Comprobante"
                receiptId={receiptCode}
                onCopy={() => showSuccess(null, 'ID de comprobante copiado')}
                detailsTitle="Ver desglose y detalles financieros"
                detailsIcon="info-circle"
                detailsModalTitle="Desglose y detalles financieros"
                detailsDisabled={isLoadingDetails}
                detailsContent={detailsContent}
                mobileDetailsContent={mobileDetailsContent}
                leftIconActions={leftIconActions}
                primaryButtonLabel="VER ARTÍCULOS"
                primaryButtonIcon="shopping-bag"
                onPrimaryClick={() => setIsProductosOpen(true)}
                primaryButtonLoading={isLoadingDetails}
                downloadIcon="download"
                onDownload={handleDescargarVenta}
                downloadDisabled={isLoadingDetails}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingPago || loadingDeuda || loadingPedido}
                menuDisabled={isLoadingDetails}
                showActions={showActions}
                alwaysShowPrimaryButton={true}
            />

            <EliminarMovimiento
                isOpen={isEliminarOpen}
                onClose={() => setIsEliminarOpen(false)}
                movimientoSeleccionado={movimiento}
                onEliminar={handleMovimientoEliminado}
            />

            <AnularMovimiento
                isOpen={isAnularOpen}
                onClose={() => setIsAnularOpen(false)}
                movimientoSeleccionado={movimiento}
                onAnular={handleMovimientoAnulado}
            />

            <EditarMovimiento
                isOpen={isEditarOpen}
                onClose={() => setIsEditarOpen(false)}
                movimientoSeleccionado={movimiento}
                onGuardar={handleMovimientoActualizado}
            />

            <ProductosMovimiento
                isOpen={isProductosOpen}
                onClose={() => setIsProductosOpen(false)}
                movimientoActual={movimiento}
                movimiento={movimiento}
            />

            <ViewInfoPago
                isOpen={isPagoViewOpen}
                onClose={() => setIsPagoViewOpen(false)}
                pago={selectedPago}
                onEliminar={() => setHideGastos(true)}
                showActions={false}
            />

            <ViewInfoDeuda
                isOpen={isDeudaViewOpen}
                onClose={() => setIsDeudaViewOpen(false)}
                deuda={selectedDeuda}
                onEliminar={() => setHideDeudas(true)}
                showActions={false}
            />

            <ViewInfoPedido
                isOpen={isPedidoViewOpen}
                setIsOpen={setIsPedidoViewOpen}
                onClose={() => setIsPedidoViewOpen(false)}
                pedido={selectedPedido}
                showActions={false}
                onIngresar={(updatedPedido) => {
                    setIsPedidoViewOpen(false);
                    if (updatedPedido && updatedPedido.estado === 'Pendiente') {
                        onClose();
                        if (onEliminar) onEliminar(movimiento.id);
                    }
                }}
            />

            <DescargarDatos
                isOpen={isDescargaOpen}
                setIsOpen={setIsDescargaOpen}
                titulo="Descargar Venta"
                subtitulo="SELECCIONA EL FORMATO QUE PREFIERAS PARA DESCARGAR."
                informacionSuperior={informacionSuperiorDescarga}
                tablaHeaders={tablaHeadersDescarga}
                tablaValores={tablaValoresDescarga}
                nombreArchivo="NT"
                tituloDocumento="NOTA DE ENTREGA"
                esMovimiento={true}
                fechaMovimiento={rawFechaStr}
                clienteInfo={{
                    nombre: clienteProveedorNombre || '',
                    numeroOrden: movimiento?.numero_orden || ''
                }}
            />

            <SeleccionarUbicacionModal
                isOpen={isUbicacionOpen}
                onClose={() => setIsUbicacionOpen(false)}
                initialLocation={movimiento?.ubicacion}
                readOnly={true}
            />
        </>
    );
};

export default ViewInfo;
