import React, { useState } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import { useToast } from '../../../../context/ToastContext';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import movimientosAcopioService from '../../../../services/movimientosAcopioService';
import ViewInfoMovimiento from '../../../registros-pedidos/movimientos/modals-alm/ViewInfo';
import ViewInfoMovimientoAcopio from '../../../registros-pedidos/movimientos/modals/ViewInfoAcopio';
import ViewInfoPedidoAcopio from '../../../registros-pedidos/pedidos/modals/ViewInfoAcopio';
import pedidosAcopioService from '../../../../services/pedidosAcopioService';
import EliminarPago from './EliminarPago';

const ViewInfo = ({ isOpen, onClose, pago, onEdit, onEliminar, showActions = false }) => {
    const { formatPrice } = useFormatNumber();
    const { showDanger } = useToast();

    const [isViewMovimientoOpen, setIsViewMovimientoOpen] = useState(false);
    const [selectedMovimiento, setSelectedMovimiento] = useState(null);
    const [loadingMovimiento, setLoadingMovimiento] = useState(false);

    const [isViewMovimientoAcopioOpen, setIsViewMovimientoAcopioOpen] = useState(false);
    const [selectedMovimientoAcopio, setSelectedMovimientoAcopio] = useState(null);
    const [loadingMovimientoAcopio, setLoadingMovimientoAcopio] = useState(false);

    const [isViewPedidoAcopioOpen, setIsViewPedidoAcopioOpen] = useState(false);
    const [selectedPedidoAcopio, setSelectedPedidoAcopio] = useState(null);
    const [loadingPedidoAcopio, setLoadingPedidoAcopio] = useState(false);

    const [isEliminarOpen, setIsEliminarOpen] = useState(false);

    const handleVerPedidoAcopio = async () => {
        if (!pago.pedido_acopio_id) return;
        setLoadingPedidoAcopio(true);
        try {
            const response = await pedidosAcopioService.getById(pago.pedido_acopio_id);
            if (response.success && response.data) {
                setSelectedPedidoAcopio(response.data);
                setIsViewPedidoAcopioOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener el pedido de acopio');
            }
        } catch (error) {
            showDanger(null, 'Revisa tu conexión a internet');
        } finally {
            setLoadingPedidoAcopio(false);
        }
    };

    const fechaPagoStr = pago?.fecha_gasto ? (typeof pago.fecha_gasto === 'string' ? pago.fecha_gasto.substring(0, 10) : pago.fecha_gasto) : '';
    const fechaPagoLiteral = useFechaLiteral(fechaPagoStr, false) || fechaPagoStr;

    if (!pago) return null;

    const handleVerMovimiento = async () => {
        if (!pago.movimiento_entrada_id) return;
        setLoadingMovimiento(true);
        try {
            const response = await movimientosAlmacenService.getById(pago.movimiento_entrada_id);
            if (response.success && response.data) {
                setSelectedMovimiento(response.data);
                setIsViewMovimientoOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener el movimiento');
            }
        } catch (error) {
            showDanger(null, 'Revisa tu conexión a internet');
        } finally {
            setLoadingMovimiento(false);
        }
    };

    const handleVerMovimientoAcopio = async () => {
        if (!pago.movimiento_acopio_entrada_id) return;
        setLoadingMovimientoAcopio(true);
        try {
            const response = await movimientosAcopioService.getById(pago.movimiento_acopio_entrada_id);
            if (response.success && response.data) {
                setSelectedMovimientoAcopio(response.data);
                setIsViewMovimientoAcopioOpen(true);
            } else {
                showDanger(null, response.message || 'Error al obtener el movimiento de acopio');
            }
        } catch (error) {
            showDanger(null, 'Revisa tu conexión a internet');
        } finally {
            setLoadingMovimientoAcopio(false);
        }
    };

    const metodoLabel = pago.metodo_pago
        ? String(pago.metodo_pago).toUpperCase()
        : 'PAGO';
    const observaciones = pago.observaciones || pago.detalle || '';

    const detailsContent = (
        <>
            {observaciones && (
                <ColumnInfo
                    title="Observaciones"
                    noScroll={true}
                    items={[{ text: observaciones }]}
                />
            )}
            <ColumnInfo
                title="Finanzas"
                noScroll={true}
                items={[
                    { clave: 'Monto', valor: `Bs. ${formatPrice(pago.valor)}` }
                ]}
                finance={true}
                financeTotal={`Bs. ${formatPrice(pago.valor)}`}
            />
        </>
    );

    const menuOptions = [
        pago.movimiento_entrada_id && {
            label: 'Ver Almacén',
            icon: 'file',
            disabled: loadingMovimiento,
            onClick: handleVerMovimiento
        },
        pago.movimiento_acopio_entrada_id && {
            label: 'Ver Acopio',
            icon: 'file',
            disabled: loadingMovimientoAcopio,
            onClick: handleVerMovimientoAcopio
        },
        pago.pedido_acopio_id && {
            label: 'Ver Pedido',
            icon: 'package',
            disabled: loadingPedidoAcopio,
            onClick: handleVerPedidoAcopio
        },
        {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ].filter(Boolean);

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isViewMovimientoOpen && !isViewMovimientoAcopioOpen && !isViewPedidoAcopioOpen && !isEliminarOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                statusText="Registrado"
                statusType="info"
                icon="wallet"
                title={pago.concepto || 'Sin concepto'}
                subtitle={fechaPagoLiteral}
                totalLabel="TOTAL PAGADO"
                totalValue={`Bs. ${formatPrice(pago.valor)}`}
                badgeLabel={metodoLabel}
                badgeIcon="money"
                receiptIdLabel={pago.proveedor ? 'Proveedor' : undefined}
                receiptId={pago.proveedor?.name}
                copyable={false}
                detailsTitle="Ver detalles"
                detailsIcon="info-circle"
                detailsModalTitle="Detalles"
                detailsContent={detailsContent}
                mobileDetailsContent={detailsContent}
                primaryButtonLabel="EDITAR PAGO"
                primaryButtonIcon="edit"
                onPrimaryClick={() => {
                    if (onEdit) onEdit(pago);
                }}
                downloadIcon={null}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingMovimiento || loadingMovimientoAcopio || loadingPedidoAcopio}
                showActions={showActions}
            />

            {isViewMovimientoOpen && selectedMovimiento && (
                <ViewInfoMovimiento
                    isOpen={isViewMovimientoOpen}
                    onClose={() => setIsViewMovimientoOpen(false)}
                    movimiento={selectedMovimiento}
                    isAcopio={false}
                    showActions={false}
                    onActualizar={(updatedMovimiento) => {
                        setSelectedMovimiento((prev) => (prev ? { ...prev, ...updatedMovimiento } : updatedMovimiento));
                    }}
                    onAnular={() => {
                        setIsViewMovimientoOpen(false);
                        onClose();
                        if (onEliminar) onEliminar(pago.id);
                    }}
                />
            )}

            {isViewMovimientoAcopioOpen && selectedMovimientoAcopio && (
                <ViewInfoMovimientoAcopio
                    isOpen={isViewMovimientoAcopioOpen}
                    onClose={() => setIsViewMovimientoAcopioOpen(false)}
                    movimiento={selectedMovimientoAcopio}
                    showActions={false}
                    onAnular={() => {
                        setIsViewMovimientoAcopioOpen(false);
                        onClose();
                        if (onEliminar) onEliminar(pago.id);
                    }}
                />
            )}

            {isViewPedidoAcopioOpen && selectedPedidoAcopio && (
                <ViewInfoPedidoAcopio
                    isOpen={isViewPedidoAcopioOpen}
                    onClose={() => setIsViewPedidoAcopioOpen(false)}
                    pedido={selectedPedidoAcopio}
                    showActions={false}
                    onAnular={() => {
                        setIsViewPedidoAcopioOpen(false);
                        onClose();

                        const deletedIds = [];
                        if (selectedPedidoAcopio.gasto_id) deletedIds.push(selectedPedidoAcopio.gasto_id);
                        if (selectedPedidoAcopio.gasto_otros_id) deletedIds.push(selectedPedidoAcopio.gasto_otros_id);
                        // Asegurar que el pago actual se elimine aunque no estuviera referenciado igual (por precaución)
                        if (!deletedIds.includes(pago.id)) deletedIds.push(pago.id);

                        if (onEliminar) onEliminar(deletedIds);
                    }}
                />
            )}

            <EliminarPago
                isOpen={isEliminarOpen}
                onClose={(wasDeleted) => {
                    setIsEliminarOpen(false);
                    if (wasDeleted) {
                        onClose();
                    }
                }}
                pagoSeleccionado={pago}
                onEliminar={(id) => {
                    if (onEliminar) onEliminar(id);
                }}
            />
        </>
    );
};

export default ViewInfo;
