import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReceiptView from '../../../../components/views/ReceiptView';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFormatNumberPrice from '../../../../hooks/useFormatNumberPrice';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import ProductosMovimiento from '../../../registros-pedidos/movimientos/modals/ProductosMovimiento';
import AprobarCotizacion from './AprobarCotizacion';
import AnularAprobacion from './AnularAprobacion';
import CompletarCotizacion from './CompletarCotizacion';
import AnularCompletado from './AnularCompletado';
import EliminarCotizacion from './EliminarCotizacion';
import DescargarDatos from '../../../../components/ui/DescargarDatos';
import Skeleton from '../../../../components/common/widgets/Skeleton';
import cotizacionesService from '../../../../services/cotizacionesService';
import { useToast } from '../../../../context/ToastContext';

const ViewInfoCotizacion = ({ isOpen, onClose, cotizacion: propsCotizacion, onUpdate, onEliminar, showActions = false }) => {
    const navigate = useNavigate();
    const { formatPrice } = useFormatNumber();
    const { calculateSubtotal, calculateSpecialPrice } = useFormatNumberPrice();
    const { showSuccess } = useToast();
    const [isProductosOpen, setIsProductosOpen] = useState(false);
    const [isDescargaOpen, setIsDescargaOpen] = useState(false);

    // Estados para modales de workflow
    const [isAprobarOpen, setIsAprobarOpen] = useState(false);
    const [isAnularAprobacionOpen, setIsAnularAprobacionOpen] = useState(false);
    const [isCompletarOpen, setIsCompletarOpen] = useState(false);
    const [isAnularCompletadoOpen, setIsAnularCompletadoOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);

    const [productosCotizacion, setProductosCotizacion] = useState(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    React.useEffect(() => {
        if (isOpen && propsCotizacion) {
            if (productosCotizacion && productosCotizacion._id === propsCotizacion.id) {
                return;
            }
            if (propsCotizacion.productos && propsCotizacion.productos.length > 0) {
                return;
            }

            setProductosCotizacion(null);
            setIsLoadingDetails(true);

            cotizacionesService.getProductos(propsCotizacion.id)
                .then((res) => {
                    if (res && res.success && res.data) {
                        const prods = res.data;
                        prods._id = propsCotizacion.id;
                        setProductosCotizacion(prods);
                    }
                })
                .catch(() => {})
                .finally(() => {
                    setIsLoadingDetails(false);
                });
        }
    }, [isOpen, propsCotizacion, productosCotizacion]);

    const cotizacion = {
        ...propsCotizacion,
        productos: (propsCotizacion?.productos && propsCotizacion.productos.length > 0)
            ? propsCotizacion.productos
            : (productosCotizacion || [])
    };

    const rawFechaStr = cotizacion?.fecha || cotizacion?.date || cotizacion?.created_at || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || rawFechaStr;
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    const rawFechaVencimiento = cotizacion?.fecha_vencimiento || '';
    const fechaVencimientoLiteral = useFechaLiteral(rawFechaVencimiento, false, true) || rawFechaVencimiento;

    if (!cotizacion) return null;

    const clienteNombre = cotizacion.cliente?.name || '';
    const responsableNombre = cotizacion?.user?.name || cotizacion?.personal?.name || '';

    let title = '';
    if (clienteNombre) {
        title = clienteNombre;
    } else if (cotizacion.productos && cotizacion.productos.length === 1) {
        title = cotizacion.productos[0]?.producto?.name || 'Cotización';
    } else {
        title = 'Cotización';
    }

    // Cálculos para el bloque de finanzas
    let subtotalNum = (cotizacion.productos || []).reduce((sum, p) => sum + calculateSubtotal(p.cantidad, p.precio_unitario || p.precio, p.producto?.grup, cotizacion?.agrupado, true), 0);
    subtotalNum = Math.round(subtotalNum * 10) / 10;

    const descValNum = parseFloat(cotizacion.descuento) || 0;
    const aumValNum = parseFloat(cotizacion.aumento) || 0;
    const esPorcentaje = cotizacion.porcentaje;

    const descCalculadoNum = esPorcentaje ? subtotalNum * (descValNum / 100) : descValNum;
    const aumCalculadoNum = esPorcentaje ? subtotalNum * (aumValNum / 100) : aumValNum;

    const totalFinalNum = (cotizacion.total !== undefined && cotizacion.total !== null)
        ? (parseFloat(cotizacion.total) || 0)
        : (propsCotizacion?.total !== undefined && propsCotizacion?.total !== null)
            ? (parseFloat(propsCotizacion.total) || 0)
            : Math.round((subtotalNum - descCalculadoNum + aumCalculadoNum) * 10) / 10;

    const descPerc = esPorcentaje
        ? descValNum
        : (subtotalNum > 0 ? (descValNum / subtotalNum) * 100 : 0);
    const aumPerc = esPorcentaje
        ? aumValNum
        : (subtotalNum > 0 ? (aumValNum / subtotalNum) * 100 : 0);

    const informacionSuperiorDescarga = {
        'Fecha': fechaLiteral,
        'Cliente': clienteNombre || 'Cliente ocasional',
        'Método de pago': cotizacion?.metodo_pago ? (cotizacion.metodo_pago.charAt(0).toUpperCase() + cotizacion.metodo_pago.slice(1)) : ''
    };
    if (cotizacion?.codigo) informacionSuperiorDescarga['Código'] = cotizacion.codigo;
    if (cotizacion?.numero_cotizacion) informacionSuperiorDescarga['Nº Cotización'] = cotizacion.numero_cotizacion;
    if (cotizacion?.agrupado !== undefined && cotizacion?.agrupado !== null) {
        informacionSuperiorDescarga['Modalidad'] = cotizacion.agrupado ? 'Grupos' : 'Unidades';
    }
    if (cotizacion?.precio?.name) {
        informacionSuperiorDescarga['Tipo de Precio'] = cotizacion.precio.name;
    }
    if (responsableNombre) informacionSuperiorDescarga['Responsable'] = responsableNombre;
    if (rawFechaVencimiento) informacionSuperiorDescarga['Vencimiento'] = fechaVencimientoLiteral;
    if (cotizacion.observaciones) informacionSuperiorDescarga['Observaciones'] = cotizacion.observaciones;
    informacionSuperiorDescarga['Subtotal'] = `Bs. ${formatPrice(subtotalNum)}`;
    if (descValNum > 0) informacionSuperiorDescarga['Descuento'] = `Bs. ${formatPrice(descCalculadoNum)}`;
    if (aumValNum > 0) informacionSuperiorDescarga['Aumento'] = `Bs. ${formatPrice(aumCalculadoNum)}`;
    informacionSuperiorDescarga['Total'] = `Bs. ${formatPrice(totalFinalNum)}`;

    const tablaHeadersDescarga = ['Producto', 'Cantidad', 'Precio Unitario', 'Subtotal'];
    const tablaValoresDescarga = (cotizacion?.productos || []).map((p) => {
        const cant = Number(p.cantidad ?? 0);
        const prec = Number(p.precio_unitario ?? p.precio ?? 0);
        const name = p.name || p.producto?.name || 'Desconocido';
        const code = p.type_measure?.code || p.producto?.type_measure?.code || '';

        const grup = Number(p.producto?.grup ?? 0);
        const esAgrupado = cotizacion?.agrupado && grup > 0;

        let cantidadStr = `${cant}`;
        const precioDescarga = calculateSpecialPrice(prec, grup, esAgrupado, true);
        const subt = calculateSubtotal(cant, prec, grup, cotizacion?.agrupado, true);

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

    const getStatusColor = (estado) => {
        switch (estado) {
            case 'pendiente': return 'warning';
            case 'aprobada': return 'success';
            case 'anulado': return 'error';
            case 'completado': return 'info';
            default: return 'info';
        }
    };

    const getStatusIcon = (estado) => {
        switch (estado) {
            case 'pendiente': return 'time-five';
            case 'aprobada': return 'check';
            case 'anulado': return 'x';
            case 'completado': return 'check';
            default: return 'file';
        }
    };

    const handleRealizarVenta = () => {
        const ventaData = {
            prices_types_id: cotizacion.prices_types_id || cotizacion.precio?.id,
            modalidad: cotizacion.agrupado ? 'grupos' : 'unidades',
            productos_lista: (cotizacion.productos || []).map((p) => {
                const grup = parseFloat(p.producto?.grup) || 0;
                const cantidadUD = parseFloat(p.cantidad) || 1;
                const esPorGrupo = cotizacion.agrupado && grup > 0;
                return {
                    id: p.producto?.id || p.producto_almacen_id || p.products_id || p.id,
                    cantidad: esPorGrupo ? Math.floor(cantidadUD / grup) : cantidadUD
                };
            }),
            cliente_id: cotizacion.clients_id || cotizacion.cliente?.id,
            descuento: parseFloat(cotizacion.descuento) || 0,
            aumento: parseFloat(cotizacion.aumento) || 0,
            porcentaje: !!cotizacion.porcentaje,
            metodo_pago: cotizacion.metodo_pago
        };
        localStorage.removeItem('ventaEnProgreso');
        sessionStorage.setItem('cotizacionParaVenta', JSON.stringify(ventaData));
        onClose();
        navigate('/almacen/salidas/cotizacion');
    };

    const handleCopiarCotizacion = () => {
        const ventaData = {
            prices_types_id: cotizacion.prices_types_id || cotizacion.precio?.id,
            modalidad: cotizacion.agrupado ? 'grupos' : 'unidades',
            productos_lista: (cotizacion.productos || []).map((p) => {
                const grup = parseFloat(p.producto?.grup) || 0;
                const cantidadUD = parseFloat(p.cantidad) || 1;
                const esPorGrupo = cotizacion.agrupado && grup > 0;
                return {
                    id: p.producto?.id || p.producto_almacen_id || p.products_id || p.id,
                    cantidad: esPorGrupo ? Math.floor(cantidadUD / grup) : cantidadUD
                };
            }),
            cliente_id: cotizacion.clients_id || cotizacion.cliente?.id,
            descuento: parseFloat(cotizacion.descuento) || 0,
            aumento: parseFloat(cotizacion.aumento) || 0,
            porcentaje: !!cotizacion.porcentaje,
            metodo_pago: cotizacion.metodo_pago,
            fecha: cotizacion.fecha || cotizacion.created_at || new Date().toISOString()
        };
        localStorage.removeItem('cotizacionEnProgreso');
        sessionStorage.setItem('cotizacionParaCopiar', JSON.stringify(ventaData));
        onClose();
        navigate('/almacen/cotizar/copia');
    };

    const estadoActual = cotizacion.estado || 'pendiente';
    const statusText = estadoActual.charAt(0).toUpperCase() + estadoActual.slice(1);
    const receiptCode = cotizacion.codigo
        ? (String(cotizacion.codigo).startsWith('#') ? cotizacion.codigo : `#${cotizacion.codigo}`)
        : (cotizacion.numero_cotizacion ? `#${cotizacion.numero_cotizacion}` : `#COT-${cotizacion.id}`);

    const badgeLabel = cotizacion.metodo_pago
        ? (cotizacion.metodo_pago.charAt(0).toUpperCase() + cotizacion.metodo_pago.slice(1))
        : ((cotizacion.agrupado !== undefined && cotizacion.agrupado !== null) ? (cotizacion.agrupado ? 'Grupos' : 'Unidades') : 'Cotización');
    const badgeIcon = cotizacion.metodo_pago ? 'credit-card' : (cotizacion.agrupado ? 'layer' : 'box');

    const generalInfoItems = [
        cotizacion.numero_cotizacion && {
            clave: 'Nº de Cotización',
            valor: `#${cotizacion.numero_cotizacion}`
        },
        (cotizacion.agrupado !== undefined && cotizacion.agrupado !== null) && {
            clave: 'Modalidad',
            valor: cotizacion.agrupado ? 'Grupos' : 'Unidades'
        },
        clienteNombre && {
            clave: 'Cliente',
            valor: clienteNombre
        },
        cotizacion.precio?.name && {
            clave: 'Tipo de Precio',
            valor: cotizacion.precio.name
        },
        responsableNombre && {
            clave: 'Responsable',
            valor: responsableNombre
        },
        rawFechaVencimiento && {
            clave: 'Vencimiento',
            valor: fechaVencimientoLiteral
        },
        cotizacion.observaciones && {
            clave: 'Observaciones',
            valor: cotizacion.observaciones,
            column: true
        }
    ].filter(Boolean);

    const financeItems = [
        {
            clave: 'Subtotal',
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `Bs. ${formatPrice(subtotalNum)}`
        },
        descValNum > 0 && {
            clave: `Descuento ${esPorcentaje ? `(${formatPrice(descPerc)}%)` : '(Bs.)'}`,
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `- Bs. ${formatPrice(descCalculadoNum)}`,
            colorValor: 'var(--error-color)'
        },
        aumValNum > 0 && {
            clave: `Aumento ${esPorcentaje ? `(${formatPrice(aumPerc)}%)` : '(Bs.)'}`,
            valor: isLoadingDetails ? <Skeleton width="65px" height="16px" /> : `+ Bs. ${formatPrice(aumCalculadoNum)}`,
            colorValor: 'var(--success-color)'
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
                noScroll={true}
                items={financeItems}
                finance={true}
                financeTotal={`Bs. ${formatPrice(totalFinalNum)}`}
            />
        </>
    );

    const detailsContent = renderDetailsColumns(false);
    const mobileDetailsContent = renderDetailsColumns(true);

    const menuOptions = [
        cotizacion.estado === 'pendiente' && {
            label: 'Aprobar',
            icon: 'like',
            onClick: () => setIsAprobarOpen(true)
        },
        cotizacion.estado === 'aprobada' && {
            label: 'Anular Aprobación',
            icon: 'undo',
            onClick: () => setIsAnularAprobacionOpen(true)
        },
        cotizacion.estado === 'aprobada' && {
            label: 'Completar',
            icon: 'check',
            onClick: () => setIsCompletarOpen(true)
        },
        cotizacion.estado === 'aprobada' && {
            label: 'Realizar Venta',
            icon: 'cart',
            onClick: handleRealizarVenta
        },
        cotizacion.estado === 'completado' && {
            label: 'Anular Completado',
            icon: 'undo',
            onClick: () => setIsAnularCompletadoOpen(true)
        },
        {
            label: 'Copiar',
            icon: 'copy',
            onClick: handleCopiarCotizacion
        },
        cotizacion.estado === 'pendiente' && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ].filter(Boolean);

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isProductosOpen && !isAprobarOpen && !isAnularAprobacionOpen && !isCompletarOpen && !isAnularCompletadoOpen && !isEliminarOpen && !isDescargaOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                loading={isLoadingDetails && propsCotizacion?.total === undefined}
                statusText={statusText}
                statusType={getStatusColor(cotizacion.estado)}
                icon={getStatusIcon(cotizacion.estado)}
                title={`${title}${cotizacion.numero_cotizacion ? ` (Nº ${cotizacion.numero_cotizacion})` : ''}`}
                subtitle={subtitleFormatted}
                totalLabel="TOTAL COTIZADO"
                totalValue={`Bs. ${formatPrice(totalFinalNum)}`}
                badgeLabel={badgeLabel}
                badgeIcon={badgeIcon}
                receiptIdLabel="Código de Cotización"
                receiptId={receiptCode}
                onCopy={() => showSuccess(null, 'Código de cotización copiado')}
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
                menuDisabled={isLoadingDetails}
                showActions={showActions}
                alwaysShowPrimaryButton={true}
            />

            <ProductosMovimiento
                isOpen={isProductosOpen}
                onClose={() => setIsProductosOpen(false)}
                cotizacionActual={cotizacion}
                cotizacion={cotizacion}
            />

            {/* Workflow Modals */}
            <AprobarCotizacion
                isOpen={isAprobarOpen}
                onClose={() => setIsAprobarOpen(false)}
                cotizacionSeleccionada={cotizacion}
                onAprobar={(id, nuevoEstado) => {
                    if (onUpdate) onUpdate(id, nuevoEstado);
                }}
            />

            <AnularAprobacion
                isOpen={isAnularAprobacionOpen}
                onClose={() => setIsAnularAprobacionOpen(false)}
                cotizacionSeleccionada={cotizacion}
                onAnular={(id, nuevoEstado) => {
                    if (onUpdate) onUpdate(id, nuevoEstado);
                }}
            />

            <CompletarCotizacion
                isOpen={isCompletarOpen}
                onClose={() => setIsCompletarOpen(false)}
                cotizacionSeleccionada={cotizacion}
                onCompletar={(id, nuevoEstado) => {
                    if (onUpdate) onUpdate(id, nuevoEstado);
                }}
            />

            <AnularCompletado
                isOpen={isAnularCompletadoOpen}
                onClose={() => setIsAnularCompletadoOpen(false)}
                cotizacionSeleccionada={cotizacion}
                onAnular={(id, nuevoEstado) => {
                    if (onUpdate) onUpdate(id, nuevoEstado);
                }}
            />

            <EliminarCotizacion
                isOpen={isEliminarOpen}
                onClose={() => setIsEliminarOpen(false)}
                cotizacionSeleccionada={cotizacion}
                onEliminar={(id) => {
                    if (onEliminar) onEliminar(id);
                    onClose();
                }}
            />

            <DescargarDatos
                isOpen={isDescargaOpen}
                setIsOpen={setIsDescargaOpen}
                titulo="Descargar Cotización"
                subtitulo="SELECCIONA EL FORMATO QUE PREFIERAS PARA DESCARGAR."
                informacionSuperior={informacionSuperiorDescarga}
                tablaHeaders={tablaHeadersDescarga}
                tablaValores={tablaValoresDescarga}
                nombreArchivo={`COTIZACION_${cotizacion.codigo || cotizacion.id || ''}`}
                tituloDocumento="COTIZACIÓN"
                esMovimiento={true}
                fechaMovimiento={rawFechaStr}
                clienteInfo={{
                    nombre: clienteNombre || '',
                    numeroOrden: cotizacion.numero_cotizacion || ''
                }}
            />
        </>
    );
};

export default ViewInfoCotizacion;
