import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReceiptView from '../../../../components/views/ReceiptView';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFormatNumberPrice from '../../../../hooks/useFormatNumberPrice';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import ProductosMovimiento from '../../../registros-pedidos/movimientos/modals/ProductosMovimiento';
import { useToast } from '../../../../context/ToastContext';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import ViewInfoMovimiento from '../../../registros-pedidos/movimientos/modals-alm/ViewInfo';
import IngresarPedido from './IngresarPedido';
import AnularIngreso from './AnularIngreso';
import AnularEntrega from './AnularEntrega';
import EliminarPedido from './EliminarPedido';
import VincularSalida from './VincularSalida';
import DesvincularSalida from './DesvincularSalida';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import DescargarDatos from '../../../../components/ui/DescargarDatos';
import Skeleton from '../../../../components/common/widgets/Skeleton';
import pedidosAlmacenService from '../../../../services/pedidosAlmacenService';

const ViewInfo = ({ isOpen, setIsOpen, onClose, pedido: propsPedido, onEdit, onEliminar, onAnular, onIngresar, showActions = false }) => {
    const [isProductosOpen, setIsProductosOpen] = useState(false);
    const [isDescargaOpen, setIsDescargaOpen] = useState(false);
    const [isViewMovimientoOpen, setIsViewMovimientoOpen] = useState(false);
    const [selectedMovimiento, setSelectedMovimiento] = useState(null);
    const [loadingMovimiento, setLoadingMovimiento] = useState(false);
    const [loadingMovimientoEntrada, setLoadingMovimientoEntrada] = useState(false);
    const [isIngresarOpen, setIsIngresarOpen] = useState(false);
    const [loadingIngreso, setLoadingIngreso] = useState(false);
    const [dataParaIngreso, setDataParaIngreso] = useState(null);
    const [isAnularIngresoOpen, setIsAnularIngresoOpen] = useState(false);
    const [isAnularEntregaOpen, setIsAnularEntregaOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isVincularSalidaOpen, setIsVincularSalidaOpen] = useState(false);
    const [isDesvincularSalidaOpen, setIsDesvincularSalidaOpen] = useState(false);
    const { formatPrice } = useFormatNumber();
    const { calculateSubtotal, calculateSpecialPrice } = useFormatNumberPrice();
    const { showDanger, showSuccess } = useToast();
    const navigate = useNavigate();

    const [productosPedido, setProductosPedido] = useState(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    React.useEffect(() => {
        if (isOpen && propsPedido) {
            if (propsPedido.pedido_almacen_detalle && propsPedido.pedido_almacen_detalle.length > 0) {
                return;
            }
            if (productosPedido && productosPedido.id === propsPedido.id) {
                return;
            }

            setProductosPedido(null);
            setIsLoadingDetails(true);

            pedidosAlmacenService.getProductos(propsPedido.id)
                .then((res) => {
                    if (res && res.success && res.data) {
                        setProductosPedido({ id: propsPedido.id, pedido_almacen_detalle: res.data });
                    }
                })
                .catch(() => {})
                .finally(() => {
                    setIsLoadingDetails(false);
                });
        }
    }, [isOpen, propsPedido, productosPedido]);

    const pedido = (propsPedido?.pedido_almacen_detalle && propsPedido.pedido_almacen_detalle.length > 0)
        ? propsPedido
        : (productosPedido && productosPedido.id === propsPedido?.id ? { ...propsPedido, ...productosPedido } : propsPedido);

    const handleVerMovimiento = async (movimientoId, tipo = 'salida') => {
        if (!movimientoId) return;

        if (tipo === 'entrada') setLoadingMovimientoEntrada(true);
        else setLoadingMovimiento(true);

        try {
            const response = await movimientosAlmacenService.getById(movimientoId);
            if (response.success && response.data) {
                setSelectedMovimiento(response.data);
                setIsViewMovimientoOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener el movimiento');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión');
        } finally {
            if (tipo === 'entrada') setLoadingMovimientoEntrada(false);
            else setLoadingMovimiento(false);
        }
    };

    const handlePrepararIngreso = async () => {
        if (!pedido.movimiento_salida_id) {
            showDanger(null, 'El pedido no tiene un movimiento de salida asociado.');
            return;
        }
        setLoadingIngreso(true);
        try {
            const response = await movimientosAlmacenService.getById(pedido.movimiento_salida_id);
            if (response.success && response.data) {
                setDataParaIngreso(response.data);
                setIsIngresarOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener los detalles del movimiento de salida');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión al obtener detalles');
        } finally {
            setLoadingIngreso(false);
        }
    };

    const rawFechaStr = pedido?.fecha || pedido?.created_at || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || (rawFechaStr ? new Date(rawFechaStr).toLocaleDateString() : '');
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    if (!pedido) return null;

    const solicitanteNombre = pedido.user?.name || pedido.personal?.name || '';
    const observaciones = pedido.observaciones && pedido.observaciones !== '--' ? pedido.observaciones : '';

    const obtenerTotalFormateado = (ped) => {
        if (ped?.total !== undefined && ped?.total !== null) {
            return parseFloat(ped.total) || 0;
        }
        if (propsPedido?.total !== undefined && propsPedido?.total !== null) {
            return parseFloat(propsPedido.total) || 0;
        }
        let total = (ped.pedido_almacen_detalle || []).reduce((sum, detalle) => {
            const precio = parseFloat(detalle.precio) || 0;
            const cantidad = parseFloat(detalle.cantidad) || 0;
            const subtotal = calculateSubtotal(cantidad, precio, detalle.producto_almacen?.grup, ped.agrupado, true);
            return sum + subtotal;
        }, 0);

        total = Math.round(total * 10) / 10;
        return total;
    };

    const totalNum = obtenerTotalFormateado(pedido);
    const title = 'Pedido';

    let statusDotColor = 'error';
    let heroIcon = 'time-five';
    if (pedido.estado === 'Completado') {
        statusDotColor = 'info';
        heroIcon = 'check';
    } else if (pedido.estado === 'Entregado') {
        statusDotColor = 'warning';
        heroIcon = 'package';
    }

    const informacionSuperiorDescarga = {};
    if (fechaLiteral) informacionSuperiorDescarga['Fecha'] = fechaLiteral;
    if (pedido.codigo) informacionSuperiorDescarga['Código'] = pedido.codigo;
    if (pedido.numero_pedido) informacionSuperiorDescarga['Nº Pedido'] = pedido.numero_pedido;
    if (solicitanteNombre) informacionSuperiorDescarga['Solicitante'] = solicitanteNombre;
    if (pedido.sucursales?.name || pedido.sucursal?.name) informacionSuperiorDescarga['S. Solicitante'] = pedido.sucursales?.name || pedido.sucursal?.name;
    if (pedido.sucursal_destino?.name) informacionSuperiorDescarga['S. Destino'] = pedido.sucursal_destino.name;
    if (pedido.agrupado !== undefined && pedido.agrupado !== null) {
        informacionSuperiorDescarga['Modalidad'] = pedido.agrupado ? 'Grupos' : 'Unidades';
    }
    if (pedido.precio?.name) informacionSuperiorDescarga['Tipo de Precio'] = pedido.precio.name;
    if (pedido.observaciones) informacionSuperiorDescarga['Observaciones'] = pedido.observaciones;

    informacionSuperiorDescarga['Subtotal'] = `Bs. ${formatPrice(totalNum)}`;
    informacionSuperiorDescarga['Total'] = `Bs. ${formatPrice(totalNum)}`;

    const tablaHeadersDescarga = ['Producto', 'Cantidad', 'Precio Unitario', 'Subtotal'];
    const tablaValoresDescarga = (pedido.pedido_almacen_detalle || []).map((p) => {
        const cant = Number(p.cantidad ?? 0);
        const prec = Number(p.precio ?? 0);
        const name = p.producto_almacen?.name || 'Desconocido';
        const code = p.producto_almacen?.type_measure?.code || '';

        const grup = Number(p.producto_almacen?.grup ?? 0);
        const esAgrupado = pedido?.agrupado && grup > 0;

        let cantidadStr = `${cant}`;
        const precioDescarga = calculateSpecialPrice(prec, grup, esAgrupado, true);
        const subt = calculateSubtotal(cant, prec, grup, pedido?.agrupado, true);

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

    const handleDescargar = () => setIsDescargaOpen(true);

    const handleCloseModal = () => {
        if (setIsOpen) setIsOpen(false);
        if (onClose) onClose();
    };

    const receiptCode = pedido.codigo
        ? (String(pedido.codigo).startsWith('#') ? pedido.codigo : `#${pedido.codigo}`)
        : (pedido.numero_pedido ? `#${pedido.numero_pedido}` : `#PED-${pedido.id}`);

    const badgeLabel = pedido.agrupado !== undefined && pedido.agrupado !== null
        ? (pedido.agrupado ? 'Grupos' : 'Unidades')
        : 'Pedido';
    const badgeIcon = pedido.agrupado ? 'layer' : 'box';

    const generalInfoItems = [
        pedido.numero_pedido && {
            clave: 'Nº de Pedido',
            valor: `#${pedido.numero_pedido}`
        },
        (pedido.agrupado !== undefined && pedido.agrupado !== null) && {
            clave: 'Modalidad',
            valor: pedido.agrupado ? 'Grupos' : 'Unidades'
        },
        solicitanteNombre && {
            clave: 'Solicitante',
            valor: solicitanteNombre
        },
        (pedido.sucursales?.name || pedido.sucursal?.name) && {
            clave: 'S. Solicitante',
            valor: pedido.sucursales?.name || pedido.sucursal?.name
        },
        pedido.sucursal_destino?.name && {
            clave: 'S. Destino',
            valor: pedido.sucursal_destino.name
        },
        pedido.precio?.name && {
            clave: 'Tipo de Precio',
            valor: pedido.precio.name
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
                items={[
                    {
                        clave: 'Subtotal',
                        valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `Bs. ${formatPrice(totalNum)}`
                    }
                ]}
                finance={true}
                financeTotal={`Bs. ${formatPrice(totalNum)}`}
                noScroll={true}
            />
        </>
    );

    const detailsContent = renderDetailsColumns(false);
    const mobileDetailsContent = renderDetailsColumns(true);

    const menuOptions = [
        (pedido.destino && pedido.estado === 'Pendiente') && {
            label: 'Entregar',
            icon: 'check',
            onClick: () => {
                const entregaData = {
                    prices_types_id: pedido.precio_id || pedido.precio?.id,
                    modalidad: pedido.agrupado ? 'grupos' : 'unidades',
                    productos_lista: (pedido.pedido_almacen_detalle || []).map((p) => {
                        const grup = parseFloat(p.producto_almacen?.grup) || 0;
                        const cantidadUD = parseFloat(p.cantidad) || 1;
                        const esPorGrupo = pedido.agrupado && grup > 0;
                        return {
                            id: p.producto_almacen_id || p.producto_almacen?.id || p.id,
                            cantidad: esPorGrupo ? Math.floor(cantidadUD / grup) : cantidadUD
                        };
                    }),
                    pedido_id: pedido.id
                };
                localStorage.removeItem('ventaEnProgreso');
                sessionStorage.setItem('pedidoParaEntregar', JSON.stringify(entregaData));
                handleCloseModal();
                navigate('/almacen/salidas/pedido');
            }
        },
        (pedido.destino && pedido.estado === 'Pendiente') && {
            label: 'Vincular Salida',
            icon: 'link',
            onClick: () => setIsVincularSalidaOpen(true)
        },
        pedido.movimiento_salida_id && {
            label: 'Ver Salida',
            icon: 'file',
            disabled: loadingMovimiento || loadingMovimientoEntrada,
            onClick: () => handleVerMovimiento(pedido.movimiento_salida_id, 'salida')
        },
        pedido.movimiento_entrada_id && {
            label: 'Ver Entrada',
            icon: 'file',
            disabled: loadingMovimiento || loadingMovimientoEntrada,
            onClick: () => handleVerMovimiento(pedido.movimiento_entrada_id, 'entrada')
        },
        (pedido.destino && pedido.estado === 'Entregado') && {
            label: 'Desvincular Salida',
            icon: 'unlink',
            onClick: () => setIsDesvincularSalidaOpen(true)
        },
        (pedido.destino && pedido.estado === 'Entregado') && {
            label: 'Anular Entrega',
            icon: 'block',
            onClick: () => setIsAnularEntregaOpen(true)
        },
        (!pedido.destino && pedido.estado === 'Entregado') && {
            label: 'Ingresar',
            icon: 'download',
            disabled: loadingIngreso,
            onClick: handlePrepararIngreso
        },
        (!pedido.destino && pedido.estado === 'Completado') && {
            label: 'Anular Ingreso',
            icon: 'block',
            onClick: () => setIsAnularIngresoOpen(true)
        },
        (!pedido.destino && pedido.estado === 'Pendiente') && {
            label: 'Editar',
            icon: 'edit',
            onClick: () => {
                const editarData = {
                    id: pedido.id,
                    prices_types_id: pedido.precio_id || pedido.precio?.id,
                    modalidad: pedido.agrupado ? 'grupos' : 'unidades',
                    observaciones: pedido.observaciones === '--' ? '' : (pedido.observaciones || ''),
                    fecha: pedido.fecha || pedido.date || pedido.created_at || new Date().toISOString(),
                    sucursal_destino_id: pedido.sucursal_destino_id || pedido.sucursal_destino?.id,
                    productos_lista: (pedido.pedido_almacen_detalle || []).map((p) => {
                        const grup = parseFloat(p.producto_almacen?.grup) || 0;
                        const cantidadUD = parseFloat(p.cantidad) || 1;
                        const esPorGrupo = pedido.agrupado && grup > 0;
                        return {
                            id: p.producto_almacen_id || p.producto_almacen?.id || p.id,
                            cantidad: esPorGrupo ? Math.floor(cantidadUD / grup) : cantidadUD
                        };
                    })
                };
                sessionStorage.setItem('pedidoParaEditar', JSON.stringify(editarData));
                handleCloseModal();
                navigate('/almacen/pedidos/editar');
            }
        },
        (!pedido.destino && pedido.estado === 'Pendiente') && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ].filter(Boolean);

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isProductosOpen && !isViewMovimientoOpen && !isIngresarOpen && !isAnularIngresoOpen && !isAnularEntregaOpen && !isEliminarOpen && !isDescargaOpen && !isDesvincularSalidaOpen}
                onClose={handleCloseModal}
                width="420px"
                receipt={true}
                loading={isLoadingDetails && propsPedido?.total === undefined}
                statusText={pedido.estado || 'Pendiente'}
                statusType={statusDotColor}
                icon={heroIcon}
                title={`${title}${pedido.numero_pedido ? ` (Nº ${pedido.numero_pedido})` : ''}`}
                subtitle={subtitleFormatted}
                totalLabel="TOTAL DEL PEDIDO"
                totalValue={`Bs. ${formatPrice(totalNum)}`}
                badgeLabel={badgeLabel}
                badgeIcon={badgeIcon}
                receiptIdLabel="Código de Pedido"
                receiptId={receiptCode}
                onCopy={() => showSuccess(null, 'Código de pedido copiado')}
                detailsTitle="Ver desglose y detalles financieros"
                detailsIcon="info-circle"
                detailsModalTitle="Desglose y detalles financieros"
                detailsDisabled={isLoadingDetails}
                detailsContent={detailsContent}
                mobileDetailsContent={mobileDetailsContent}
                primaryButtonLabel="VER ARTÍCULOS"
                primaryButtonIcon="shopping-bag"
                onPrimaryClick={() => setIsProductosOpen(true)}
                primaryButtonLoading={isLoadingDetails}
                downloadIcon="download"
                onDownload={handleDescargar}
                downloadDisabled={isLoadingDetails}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingMovimiento || loadingMovimientoEntrada || loadingIngreso}
                menuDisabled={isLoadingDetails}
                showActions={showActions}
                alwaysShowPrimaryButton={true}
            />

            <ProductosMovimiento
                isOpen={isProductosOpen}
                onClose={() => setIsProductosOpen(false)}
                pedido={pedido}
            />

            {isViewMovimientoOpen && selectedMovimiento && (
                <ViewInfoMovimiento
                    isOpen={isViewMovimientoOpen}
                    onClose={() => setIsViewMovimientoOpen(false)}
                    movimiento={selectedMovimiento}
                    showActions={false}
                    onActualizar={(updatedMovimiento) => {
                        setSelectedMovimiento((prev) => (prev ? { ...prev, ...updatedMovimiento } : updatedMovimiento));
                    }}
                />
            )}

            <IngresarPedido
                isOpen={isIngresarOpen}
                setIsOpen={setIsIngresarOpen}
                pedido={pedido}
                movimientoSalida={dataParaIngreso}
                onIngresado={(updatedPedido) => {
                    setIsIngresarOpen(false);
                    if (onIngresar) onIngresar(updatedPedido);
                }}
            />

            <AnularIngreso
                isOpen={isAnularIngresoOpen}
                setIsOpen={setIsAnularIngresoOpen}
                pedido={pedido}
                onAnulado={(updatedPedido) => {
                    if (onIngresar) onIngresar(updatedPedido);
                    else if (onEdit) onEdit(updatedPedido);
                }}
            />

            <AnularEntrega
                isOpen={isAnularEntregaOpen}
                setIsOpen={setIsAnularEntregaOpen}
                pedido={pedido}
                isAcopio={false}
                onAnulado={(updatedPedido) => {
                    if (onIngresar) onIngresar(updatedPedido);
                    else if (onEdit) onEdit(updatedPedido);
                }}
            />

            <EliminarPedido
                isOpen={isEliminarOpen}
                setIsOpen={setIsEliminarOpen}
                pedido={pedido}
                isAcopio={false}
                onDeleted={(id) => {
                    handleCloseModal();
                    if (onEliminar) onEliminar(id);
                }}
            />

            <VincularSalida
                isOpen={isVincularSalidaOpen}
                onClose={() => setIsVincularSalidaOpen(false)}
                pedido={pedido}
                onVinculado={(updatedPedido) => {
                    setIsVincularSalidaOpen(false);
                    if (onIngresar) onIngresar(updatedPedido);
                    else if (onEdit) onEdit(updatedPedido);
                }}
            />

            <DesvincularSalida
                isOpen={isDesvincularSalidaOpen}
                setIsOpen={setIsDesvincularSalidaOpen}
                pedido={pedido}
                onDesvinculado={(updatedPedido) => {
                    if (onIngresar) onIngresar(updatedPedido);
                    else if (onEdit) onEdit(updatedPedido);
                }}
            />

            <DescargarDatos
                isOpen={isDescargaOpen}
                setIsOpen={setIsDescargaOpen}
                titulo="Descargar Pedido"
                subtitulo="SELECCIONA EL FORMATO QUE PREFIERAS PARA DESCARGAR."
                informacionSuperior={informacionSuperiorDescarga}
                tablaHeaders={tablaHeadersDescarga}
                tablaValores={tablaValoresDescarga}
                nombreArchivo={`PEDIDO_${pedido.codigo || pedido.id || ''}`}
                tituloDocumento="PEDIDO"
                clienteInfo={{
                    nombre: solicitanteNombre || '',
                    numeroOrden: pedido.numero_pedido || ''
                }}
            />
        </>
    );
};

export default ViewInfo;
