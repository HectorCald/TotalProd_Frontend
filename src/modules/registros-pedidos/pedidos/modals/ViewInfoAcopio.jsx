import React, { useState } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import AnularEntregaAcopio from './materia-prima/AnularEntrega';
import EliminarPedido from './EliminarPedido';
import EntregarPedidoAcopio from './materia-prima/EntregarPedidoAcopio';
import gastosService from '../../../../services/gastosService';
import { useToast } from '../../../../context/ToastContext';
import ViewInfoPago from '../../../finanzas/pagos/modals/ViewInfo';
import ConfirmacionEntrada from '../../../inventario/materia-prima/canasta/confirmations/ConfirmacionEntrada';
import ViewInfoMovimiento from '../../movimientos/modals/ViewInfoAcopio';
import pedidosAcopioService from '../../../../services/pedidosAcopioService';
import movimientosAcopioService from '../../../../services/movimientosAcopioService';
import AnularIngreso from './materia-prima/AnularIngreso';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';

const ViewInfoAcopio = ({ isOpen, setIsOpen, onClose, pedido, onEliminar, onAnular, onEdit, showActions = false }) => {
    const { showDanger, showSuccess } = useToast();
    const [isAnularEntregaOpen, setIsAnularEntregaOpen] = useState(false);
    const [isAnularIngresoOpen, setIsAnularIngresoOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isEntregarOpen, setIsEntregarOpen] = useState(false);

    const [isPagoCompraOpen, setIsPagoCompraOpen] = useState(false);
    const [selectedPagoCompra, setSelectedPagoCompra] = useState(null);
    const [loadingPagoCompra, setLoadingPagoCompra] = useState(false);

    const [isPagoTransporteOpen, setIsPagoTransporteOpen] = useState(false);
    const [selectedPagoTransporte, setSelectedPagoTransporte] = useState(null);
    const [loadingPagoTransporte, setLoadingPagoTransporte] = useState(false);

    const [isConfirmacionEntradaOpen, setIsConfirmacionEntradaOpen] = useState(false);

    const [isMovimientoOpen, setIsMovimientoOpen] = useState(false);
    const [selectedMovimiento, setSelectedMovimiento] = useState(null);
    const [loadingMovimiento, setLoadingMovimiento] = useState(false);

    const rawFechaStr = pedido?.fecha || pedido?.created_at || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || (rawFechaStr ? new Date(rawFechaStr).toLocaleDateString() : '');
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    const rawFechaEntregaStr = pedido?.fecha_entregado || '';
    const fechaEntregaLiteral = useFechaLiteral(rawFechaEntregaStr, false, true) || (rawFechaEntregaStr ? new Date(rawFechaEntregaStr).toLocaleDateString() : '');

    if (!pedido) return null;

    const handleVerPagoCompra = async () => {
        const pagoId = pedido.gasto_id;
        if (!pagoId) return;
        setLoadingPagoCompra(true);
        try {
            const res = await gastosService.getById(pagoId);
            if (res.success) {
                setSelectedPagoCompra(res.data);
                setIsPagoCompraOpen(true);
            } else {
                showDanger(null, 'El pago fue eliminado o no existe.');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión');
        } finally {
            setLoadingPagoCompra(false);
        }
    };

    const handleVerPagoTransporte = async () => {
        const pagoId = pedido.gasto_otros_id;
        if (!pagoId) return;
        setLoadingPagoTransporte(true);
        try {
            const res = await gastosService.getById(pagoId);
            if (res.success) {
                setSelectedPagoTransporte(res.data);
                setIsPagoTransporteOpen(true);
            } else {
                showDanger(null, 'El pago de transporte fue eliminado o no existe.');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión');
        } finally {
            setLoadingPagoTransporte(false);
        }
    };

    const handleSuccessIngreso = async (movimientoCreado) => {
        if (!movimientoCreado?.id) return;
        try {
            // Actualizar estado del pedido a Completado y registrar movimiento_entrada_id
            const res = await pedidosAcopioService.updateEstado(pedido.id, 'Completado', movimientoCreado.id);
            if (res.success) {
                showSuccess(null, 'El pedido se ha completado exitosamente.');
                if (onEdit) onEdit({ ...pedido, estado: 'Completado', movimiento_entrada_id: movimientoCreado.id });
            } else {
                showDanger(null, res.message || 'No se pudo completar el pedido.');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión al completar el pedido');
        }
    };

    const handleVerMovimiento = async () => {
        if (!pedido.movimiento_entrada_id) return;
        setLoadingMovimiento(true);
        try {
            const response = await movimientosAcopioService.getById(pedido.movimiento_entrada_id);
            if (response.success && response.data) {
                setSelectedMovimiento(response.data);
                setIsMovimientoOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener el movimiento');
            }
        } catch (error) {
            showDanger(null, 'Error de conexión');
        } finally {
            setLoadingMovimiento(false);
        }
    };

    const handleCloseModal = () => {
        if (setIsOpen) setIsOpen(false);
        if (onClose) onClose();
    };

    const solicitanteNombre = pedido.user?.name || pedido.personal?.name || '';
    const title = pedido.producto_acopio?.name || 'Producto desconocido';

    let statusDotColor = 'error';
    let heroIcon = 'time-five';
    if (pedido.estado === 'Completado') {
        statusDotColor = 'info';
        heroIcon = 'check';
    } else if (pedido.estado === 'Entregado') {
        statusDotColor = 'warning';
        heroIcon = 'package';
    }

    const tieneTransporte = pedido.gasto_otros_id != null;
    const rawReceiptCode = pedido.codigo
        ? String(pedido.codigo).replace(/^#/, '')
        : (pedido.numero_pedido ? String(pedido.numero_pedido) : `PED-${pedido.id}`);
    const receiptCode = `#${rawReceiptCode.slice(0, 10)}`;

    const detailsContent = (
        <>
            <ColumnInfo
                title="Solicitado"
                noScroll={true}
                items={[
                    pedido.numero_pedido && {
                        clave: 'Nº de Pedido',
                        valor: `#${pedido.numero_pedido}`
                    },
                    solicitanteNombre && {
                        clave: 'Solicitante',
                        valor: solicitanteNombre
                    },
                    {
                        clave: 'Cantidad',
                        valor: `${pedido.cantidad || '0'} ${pedido.tipo_medida || ''}`.trim()
                    },
                    pedido.observaciones && {
                        clave: 'Observaciones',
                        valor: pedido.observaciones,
                        column: true
                    }
                ].filter(Boolean)}
            />
            {(pedido.estado === 'Entregado' || pedido.estado === 'Completado') && (
                <ColumnInfo
                    title="Entregado"
                    noScroll={true}
                    items={[
                        pedido.cantidad_entregada && {
                            clave: 'Peso',
                            valor: `${pedido.cantidad_entregada} ${pedido.unidadEntregada || pedido.tipo_medida || ''}`.trim()
                        },
                        pedido.cantidad_entregada_ud && {
                            clave: 'Piezas',
                            valor: `${pedido.cantidad_entregada_ud} ${pedido.cantidad_entregada_medida || ''}`.trim()
                        },
                        pedido.estado_entrega && {
                            clave: 'Llegada',
                            valor: pedido.estado_entrega
                        },
                        pedido.fecha_entregado && {
                            clave: 'F. Entrega',
                            valor: fechaEntregaLiteral
                        }
                    ].filter(Boolean)}
                />
            )}
        </>
    );

    const menuOptions = [
        ((pedido.estado === 'Entregado' || pedido.estado === 'Completado') && pedido.gasto_id) && {
            label: 'Pago Compra',
            icon: 'wallet',
            disabled: loadingPagoCompra,
            onClick: handleVerPagoCompra
        },
        ((pedido.estado === 'Entregado' || pedido.estado === 'Completado') && tieneTransporte) && {
            label: 'Pago Transporte',
            icon: 'car',
            disabled: loadingPagoTransporte,
            onClick: handleVerPagoTransporte
        },
        (pedido.estado === 'Completado' && pedido.movimiento_entrada_id) && {
            label: 'Ver Movimiento',
            icon: 'package',
            disabled: loadingMovimiento,
            onClick: handleVerMovimiento
        },
        pedido.estado === 'Entregado' && {
            label: 'Ingresar',
            icon: 'log-in',
            onClick: () => setIsConfirmacionEntradaOpen(true)
        },
        pedido.estado === 'Pendiente' && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ].filter(Boolean);

    const primaryAction = pedido.estado === 'Completado'
        ? {
            label: 'ANULAR INGRESO',
            icon: 'undo',
            onClick: () => setIsAnularIngresoOpen(true)
        }
        : pedido.estado === 'Entregado'
            ? {
                label: 'ANULAR ENTREGA',
                icon: 'block',
                onClick: () => setIsAnularEntregaOpen(true)
            }
            : {
                label: 'ENTREGAR',
                icon: 'check',
                onClick: () => setIsEntregarOpen(true)
            };

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isAnularEntregaOpen && !isAnularIngresoOpen && !isEliminarOpen && !isPagoCompraOpen && !isPagoTransporteOpen && !isEntregarOpen && !isConfirmacionEntradaOpen && !isMovimientoOpen}
                onClose={handleCloseModal}
                width="420px"
                receipt={true}
                statusText={pedido.estado || 'Pendiente'}
                statusType={statusDotColor}
                icon={heroIcon}
                title={`${title}${pedido.numero_pedido ? ` (Nº ${pedido.numero_pedido})` : ''}`}
                subtitle={subtitleFormatted}
                totalLabel="CANTIDAD SOLICITADA"
                totalValue={`${pedido.cantidad || '0'} ${pedido.tipo_medida || ''}`.trim()}
                badgeLabel={solicitanteNombre || 'Materia Prima'}
                badgeIcon={solicitanteNombre ? 'user' : 'box'}
                receiptIdLabel="Código de Pedido"
                receiptId={receiptCode}
                onCopy={() => showSuccess(null, 'Código de pedido copiado')}
                detailsTitle="Ver detalles del pedido"
                detailsIcon="info-circle"
                detailsModalTitle="Detalles del pedido"
                detailsContent={detailsContent}
                mobileDetailsContent={detailsContent}
                primaryButtonLabel={primaryAction.label}
                primaryButtonIcon={primaryAction.icon}
                onPrimaryClick={primaryAction.onClick}
                downloadIcon={null}
                menuIcon={menuOptions.length > 0 ? 'dots-vertical-rounded' : null}
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingPagoCompra || loadingPagoTransporte || loadingMovimiento}
                showActions={showActions}
            />

            <AnularEntregaAcopio
                isOpen={isAnularEntregaOpen}
                setIsOpen={setIsAnularEntregaOpen}
                pedido={pedido}
                onAnulado={(updatedPedido) => {
                    if (onEdit) onEdit(updatedPedido);
                }}
            />

            <AnularIngreso
                isOpen={isAnularIngresoOpen}
                setIsOpen={setIsAnularIngresoOpen}
                pedido={pedido}
                onAnulado={(updatedPedido) => {
                    if (onEdit) onEdit(updatedPedido);
                }}
            />

            <EliminarPedido
                isOpen={isEliminarOpen}
                setIsOpen={setIsEliminarOpen}
                pedido={pedido}
                isAcopio={true}
                onDeleted={(id) => {
                    handleCloseModal();
                    if (onEliminar) onEliminar(id);
                }}
            />

            <EntregarPedidoAcopio
                isOpen={isEntregarOpen}
                onClose={() => setIsEntregarOpen(false)}
                pedido={pedido}
                onEntregado={(updatedPedido) => {
                    setIsEntregarOpen(false);
                    if (onEdit) onEdit(updatedPedido);
                }}
            />

            <ViewInfoPago
                isOpen={isPagoCompraOpen}
                onClose={() => setIsPagoCompraOpen(false)}
                pago={selectedPagoCompra}
                showActions={false}
            />

            <ViewInfoPago
                isOpen={isPagoTransporteOpen}
                onClose={() => setIsPagoTransporteOpen(false)}
                pago={selectedPagoTransporte}
                showActions={false}
            />

            <ConfirmacionEntrada
                isOpen={isConfirmacionEntradaOpen}
                onClose={() => setIsConfirmacionEntradaOpen(false)}
                producto={pedido.producto_acopio}
                pedidoId={pedido.id}
                hideGastosRecetas={true}
                defaultCantidad={pedido.cantidad_entregada || pedido.cantidad}
                onSuccess={handleSuccessIngreso}
            />

            {isMovimientoOpen && selectedMovimiento && (
                <ViewInfoMovimiento
                    isOpen={isMovimientoOpen}
                    onClose={() => setIsMovimientoOpen(false)}
                    movimiento={selectedMovimiento}
                    showActions={false}
                    onAnular={() => {
                        setIsMovimientoOpen(false);
                        onClose();
                        if (onEdit) onEdit({ ...pedido, estado: 'Entregado', movimiento_entrada_id: null });
                    }}
                />
            )}
        </>
    );
};

export default ViewInfoAcopio;
