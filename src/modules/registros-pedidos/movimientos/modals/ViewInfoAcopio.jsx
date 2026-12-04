import React, { useState } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import EliminarMovimiento from './EliminarMovimiento';
import AnularMovimiento from './AnularMovimiento';
import gastosService from '../../../../services/gastosService';
import { useToast } from '../../../../context/ToastContext';
import ViewInfoPago from '../../../finanzas/pagos/modals/ViewInfo';
import ViewInfoPedidoAcopio from '../../pedidos/modals/ViewInfoAcopio';
import pedidosAcopioService from '../../../../services/pedidosAcopioService';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import Mensaje from '../../../../components/common/outputs/Mensaje';

const ViewInfoAcopio = ({ isOpen, onClose, movimiento, onEdit, onEliminar, onAnular, showActions = false }) => {
    const { showDanger, showSuccess } = useToast();
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isAnularOpen, setIsAnularOpen] = useState(false);
    const [isPagoViewOpen, setIsPagoViewOpen] = useState(false);
    const [selectedPago, setSelectedPago] = useState(null);
    const [loadingPago, setLoadingPago] = useState(false);

    const [hideGastos, setHideGastos] = useState(false);

    const [isPedidoViewOpen, setIsPedidoViewOpen] = useState(false);
    const [selectedPedido, setSelectedPedido] = useState(null);
    const [loadingPedido, setLoadingPedido] = useState(false);

    React.useEffect(() => {
        if (isOpen) {
            setHideGastos(false);
        }
    }, [isOpen, movimiento]);

    const handleVerPago = async () => {
        const pagoId = movimiento.gastos && (Array.isArray(movimiento.gastos) ? movimiento.gastos[0]?.id : movimiento.gastos?.id);
        if (!pagoId) return;
        setLoadingPago(true);
        try {
            const res = await gastosService.getById(pagoId);
            if (res.success) {
                setSelectedPago(res.data);
                setIsPagoViewOpen(true);
            } else {
                showDanger(null, 'No se pudo obtener el pago: ' + (res.message || ''));
            }
        } catch (error) {
            showDanger(null, 'Error de conexión al obtener el pago');
        } finally {
            setLoadingPago(false);
        }
    };

    const handleVerPedido = async () => {
        const pedidoId = movimiento.pedidos_entrada && (Array.isArray(movimiento.pedidos_entrada) ? movimiento.pedidos_entrada[0]?.id : movimiento.pedidos_entrada?.id);
        if (!pedidoId) return;
        setLoadingPedido(true);
        try {
            const res = await pedidosAcopioService.getById(pedidoId);
            if (res.success) {
                setSelectedPedido(res.data);
                setIsPedidoViewOpen(true);
            } else {
                showDanger(null, 'No se pudo obtener el pedido: ' + (res.message || ''));
            }
        } catch (error) {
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

    const rawFechaStr = movimiento?.fecha || movimiento?.date || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || (rawFechaStr ? new Date(rawFechaStr).toLocaleDateString() : '');
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    if (!movimiento) return null;

    let clienteProveedorNombre = '';
    let esProveedor = false;
    if (movimiento.type === 'entrada') {
        clienteProveedorNombre = movimiento.proveedor?.name || '';
        esProveedor = true;
    } else {
        clienteProveedorNombre = movimiento.cliente?.name || '';
    }

    const observaciones = movimiento.observaciones || movimiento.observations || movimiento.detalle || '';
    const title = movimiento.product?.name || 'Sin producto';
    const isAnulado = movimiento.estado === 'anulado';
    const tipoLabel = movimiento.type === 'entrada' ? 'Entrada' : movimiento.type === 'transferencia' ? 'Transferencia' : 'Salida';
    const totalLabel = movimiento.type === 'entrada'
        ? 'CANTIDAD INGRESADA'
        : movimiento.type === 'transferencia'
            ? 'CANTIDAD TRANSFERIDA'
            : 'CANTIDAD RETIRADA';

    const receiptCode = movimiento.codigo
        ? (String(movimiento.codigo).startsWith('#') ? movimiento.codigo : `#${movimiento.codigo}`)
        : (movimiento.numero_orden ? `#${movimiento.numero_orden}` : `#MOV-${movimiento.id}`);

    const hasGastos = movimiento.gastos && (Array.isArray(movimiento.gastos) ? movimiento.gastos.length > 0 : Object.keys(movimiento.gastos).length > 0) && !hideGastos;
    const hasPedido = (movimiento.pedidos_entrada && (Array.isArray(movimiento.pedidos_entrada) ? movimiento.pedidos_entrada.length > 0 : Object.keys(movimiento.pedidos_entrada).length > 0))
        || (movimiento.pedidos_salida && (Array.isArray(movimiento.pedidos_salida) ? movimiento.pedidos_salida.length > 0 : Object.keys(movimiento.pedidos_salida).length > 0));

    const badgeLabel = (movimiento.type === 'salida' && movimiento.metodo_pago)
        ? (movimiento.metodo_pago.charAt(0).toUpperCase() + movimiento.metodo_pago.slice(1).toLowerCase())
        : tipoLabel;
    const badgeIcon = (movimiento.type === 'salida' && movimiento.metodo_pago) ? 'credit-card' : 'transfer';

    const detailItems = [
        movimiento.numero_orden && {
            clave: 'Nº de Orden',
            valor: `#${movimiento.numero_orden}`
        },
        {
            clave: 'Tipo',
            valor: tipoLabel
        },
        (movimiento.agrupado !== undefined && movimiento.agrupado !== null) && {
            clave: 'Modalidad',
            valor: movimiento.agrupado ? 'Grupos' : 'Unidades'
        },
        clienteProveedorNombre && {
            clave: esProveedor ? 'Proveedor' : 'Cliente',
            valor: clienteProveedorNombre
        },
        movimiento.precio?.name && {
            clave: 'Precio',
            valor: movimiento.precio.name
        },
        {
            clave: 'Cantidad',
            valor: `${movimiento.quantity || '0'} ${movimiento.product?.type_measure?.code || ''}`.trim()
        },
        observaciones && {
            clave: 'Observaciones',
            valor: observaciones,
            column: true
        }
    ].filter(Boolean);

    const renderDetailsContent = (showInfoTitle = false) => (
        <>
            {movimiento.movimiento_entrada_id && (
                <Mensaje
                    type="info"
                    message="Este movimiento está asociado al consumo de receta de una entrada de productos."
                />
            )}
            <ColumnInfo
                title={showInfoTitle ? 'Información general' : undefined}
                noScroll={true}
                items={detailItems}
            />
        </>
    );

    const detailsContent = renderDetailsContent(false);
    const mobileDetailsContent = renderDetailsContent(true);

    const menuOptions = [
        hasGastos && {
            label: 'Ver Pago',
            icon: 'wallet',
            disabled: loadingPago,
            onClick: handleVerPago
        },
        hasPedido && {
            label: 'Ver Pedido',
            icon: 'package',
            disabled: loadingPedido,
            onClick: handleVerPedido
        },
        (!isAnulado && !movimiento.movimiento_entrada_id) && {
            label: 'Editar',
            icon: 'edit',
            onClick: () => {
                onClose();
                if (onEdit) onEdit(movimiento);
            }
        },
        (!isAnulado && !movimiento.movimiento_entrada_id) && {
            label: 'Anular',
            icon: 'block',
            onClick: () => setIsAnularOpen(true)
        },
        (isAnulado && !movimiento.movimiento_entrada_id) && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ].filter(Boolean);

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isEliminarOpen && !isAnularOpen && !isPagoViewOpen && !isPedidoViewOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                statusText={isAnulado ? 'Anulado' : 'Finalizado'}
                statusType={isAnulado ? 'error' : 'info'}
                icon={isAnulado ? 'x' : 'check'}
                title={`${title}${movimiento.numero_orden ? ` (Nº ${movimiento.numero_orden})` : ''}`}
                subtitle={subtitleFormatted}
                totalLabel={totalLabel}
                totalValue={`${movimiento.quantity || '0'} ${movimiento.product?.type_measure?.code || ''}`.trim()}
                badgeLabel={badgeLabel}
                badgeIcon={badgeIcon}
                receiptIdLabel="ID de Comprobante"
                receiptId={receiptCode}
                onCopy={() => showSuccess(null, 'ID de comprobante copiado')}
                detailsTitle="Ver desglose y detalles"
                detailsIcon="info-circle"
                detailsModalTitle="Desglose y detalles"
                detailsContent={detailsContent}
                mobileDetailsContent={mobileDetailsContent}
                downloadIcon={null}
                showIconActions={menuOptions.length > 0}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingPago || loadingPedido}
                showActions={showActions}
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

            <ViewInfoPago
                isOpen={isPagoViewOpen}
                onClose={() => setIsPagoViewOpen(false)}
                pago={selectedPago}
                showActions={false}
                onEliminar={() => {
                    setHideGastos(true);
                }}
            />

            <ViewInfoPedidoAcopio
                isOpen={isPedidoViewOpen}
                setIsOpen={setIsPedidoViewOpen}
                onClose={() => setIsPedidoViewOpen(false)}
                pedido={selectedPedido}
                showActions={false}
            />
        </>
    );
};

export default ViewInfoAcopio;
