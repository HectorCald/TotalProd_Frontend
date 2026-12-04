import React, { useState, useEffect } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import { useToast } from '../../../../context/ToastContext';
import deudasService from '../../../../services/deudasService';
import RegisterBlock from '../../../../components/common/widgets/RegisterBlock';
import AgregarPagoParcial from './AgregarPagoParcial';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import ViewInfoMovimiento from '../../../registros-pedidos/movimientos/modals-alm/ViewInfo';
import EliminarDeuda from './EliminarDeuda';

const ViewInfo = ({ isOpen, onClose, deuda, onEdit, onDeudaActualizada, onEliminar, showActions = false }) => {
    const { formatPrice } = useFormatNumber();
    const { showSuccess, showDanger } = useToast();
    const [isAgregarOpen, setIsAgregarOpen] = useState(false);
    const [pagos, setPagos] = useState([]);
    const [loadingPagos, setLoadingPagos] = useState(false);
    const [deletingPagoId, setDeletingPagoId] = useState(null);
    const [isViewMovimientoOpen, setIsViewMovimientoOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [selectedMovimiento, setSelectedMovimiento] = useState(null);
    const [loadingMovimiento, setLoadingMovimiento] = useState(false);

    const handleVerMovimiento = async () => {
        if (!deuda.movimiento_salida_id) return;
        setLoadingMovimiento(true);
        try {
            const response = await movimientosAlmacenService.getById(deuda.movimiento_salida_id);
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

    const loadPagos = async () => {
        if (!deuda?.id) return;
        setLoadingPagos(true);
        try {
            const response = await deudasService.getPagosParciales(deuda.id);
            if (response.success) {
                const sorted = (response.data || []).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
                setPagos(sorted);
            } else {
                showDanger(null, response.message || 'Error al obtener pagos parciales');
            }
        } catch (error) {
            console.error('Error al cargar pagos:', error);
            showDanger(null, 'Error al cargar pagos parciales');
        } finally {
            setLoadingPagos(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            loadPagos();
        } else {
            setPagos([]);
        }
    }, [isOpen, deuda?.id]);

    const handleEliminarPago = async (pagoId) => {
        setDeletingPagoId(pagoId);
        try {
            const response = await deudasService.deletePagoParcial(deuda.id, pagoId);
            if (response.success) {
                setPagos((prev) => prev.filter((p) => p.id !== pagoId));
                if (onDeudaActualizada && response.data) {
                    onDeudaActualizada(response.data);
                }
                showSuccess(null, 'Pago parcial eliminado exitosamente');
            } else {
                showDanger(null, response.message || 'Error al eliminar el pago');
            }
        } catch (error) {
            console.error('Error al eliminar pago parcial:', error);
            showDanger(null, 'Error al eliminar el pago parcial');
        } finally {
            setDeletingPagoId(null);
        }
    };

    const handlePagoRegistrado = (data) => {
        if (onDeudaActualizada && data?.deuda) {
            onDeudaActualizada(data.deuda);
        }
        if (data?.pago) {
            setPagos((prev) => {
                const updated = [...prev, data.pago];
                return updated.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
            });
        }
    };

    // Pre-recortar a YYYY-MM-DD ya que son fechas conceptuales (no timestamps de evento)
    const fechaDeudaStr = typeof deuda?.fecha_deuda === 'string' && deuda.fecha_deuda.length > 10 ? deuda.fecha_deuda.substring(0, 10) : (deuda?.fecha_deuda || '');
    const fechaVencimientoStr = typeof deuda?.fecha_vencimiento === 'string' && deuda.fecha_vencimiento.length > 10 ? deuda.fecha_vencimiento.substring(0, 10) : (deuda?.fecha_vencimiento || '');
    const fechaDeudaLiteral = useFechaLiteral(fechaDeudaStr, false) || fechaDeudaStr;
    const fechaVencimientoLiteral = useFechaLiteral(fechaVencimientoStr, false) || fechaVencimientoStr;

    if (!deuda) return null;

    const totalPagado = Math.max(0, (parseFloat(deuda.monto_total) || 0) - (parseFloat(deuda.saldo_pendiente) || 0));
    const estadoLower = (deuda.estado || '').toLowerCase();
    const statusType = estadoLower.startsWith('pagad') ? 'success' : estadoLower.startsWith('vencid') ? 'error' : 'warning';
    const statusText = deuda.estado ? (deuda.estado.charAt(0).toUpperCase() + deuda.estado.slice(1)) : 'Pendiente';
    const heroIcon = statusType === 'success' ? 'check' : statusType === 'error' ? 'x' : 'time-five';

    const detailsContent = (
        <>
            <ColumnInfo
                title="Detalles"
                noScroll={true}
                items={[
                    deuda.cliente && {
                        clave: 'Cliente',
                        valor: deuda.cliente.name || 'Cliente'
                    },
                    deuda.observaciones && {
                        clave: 'Observaciones',
                        valor: deuda.observaciones,
                        column: true
                    }
                ].filter(Boolean)}
            />
            <ColumnInfo
                title="Finanzas"
                noScroll={true}
                items={[
                    { clave: 'Monto Total', valor: `Bs. ${formatPrice(deuda.monto_total)}` },
                    { clave: 'Total Pagado', valor: `Bs. ${formatPrice(totalPagado)}` }
                ]}
                finance={true}
                financeLabel="Saldo Pendiente:"
                financeTotal={`Bs. ${formatPrice(deuda.saldo_pendiente)}`}
            />
            <RegisterBlock
                title="Historial de Pagos"
                items={pagos}
                loading={loadingPagos}
                onDelete={showActions ? handleEliminarPago : undefined}
                deletingId={deletingPagoId}
            />
        </>
    );

    const menuOptions = [
        deuda.movimiento_salida_id && {
            label: 'Ver Movimiento',
            icon: 'file',
            disabled: loadingMovimiento,
            onClick: handleVerMovimiento
        },
        {
            label: 'Editar',
            icon: 'edit',
            onClick: () => {
                if (onEdit) onEdit(deuda);
            }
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
                isOpen={isOpen && !isViewMovimientoOpen && !isEliminarOpen}
                onClose={onClose}
                width="420px"
                receipt={true}
                statusText={statusText}
                statusType={statusType}
                icon={heroIcon}
                title={deuda.concepto || 'Sin concepto'}
                subtitle={fechaDeudaLiteral}
                totalLabel="SALDO PENDIENTE"
                totalValue={`Bs. ${formatPrice(deuda.saldo_pendiente)}`}
                badgeLabel={deuda.cliente?.name || 'Deuda'}
                badgeIcon={deuda.cliente ? 'user' : 'credit-card'}
                receiptIdLabel={fechaVencimientoLiteral ? 'Vencimiento' : undefined}
                receiptId={fechaVencimientoLiteral || undefined}
                copyable={false}
                detailsTitle="Ver desglose y pagos"
                detailsIcon="info-circle"
                detailsModalTitle="Desglose y pagos"
                detailsDisabled={loadingPagos}
                detailsContent={detailsContent}
                mobileDetailsContent={detailsContent}
                primaryButtonLabel="NUEVO PAGO"
                primaryButtonIcon="plus"
                onPrimaryClick={() => setIsAgregarOpen(true)}
                primaryButtonDisabled={parseFloat(deuda.saldo_pendiente) <= 0}
                downloadIcon={null}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                menuLoading={loadingMovimiento}
                showActions={showActions}
            />

            {isAgregarOpen && (
                <AgregarPagoParcial
                    isOpen={isAgregarOpen}
                    onClose={() => setIsAgregarOpen(false)}
                    deuda={deuda}
                    onPagoRegistrado={handlePagoRegistrado}
                />
            )}

            {isViewMovimientoOpen && selectedMovimiento && (
                <ViewInfoMovimiento
                    isOpen={isViewMovimientoOpen}
                    onClose={() => setIsViewMovimientoOpen(false)}
                    movimiento={selectedMovimiento}
                    showActions={false}
                    onActualizar={(updatedMovimiento) => {
                        setSelectedMovimiento((prev) => (prev ? { ...prev, ...updatedMovimiento } : updatedMovimiento));
                    }}
                    onAnular={() => {
                        setIsViewMovimientoOpen(false);
                        onClose();
                        if (onEliminar) onEliminar(deuda.id);
                    }}
                />
            )}

            <EliminarDeuda
                isOpen={isEliminarOpen}
                onClose={(wasDeleted) => {
                    setIsEliminarOpen(false);
                    if (wasDeleted) {
                        onClose();
                    }
                }}
                deudaSeleccionada={deuda}
                onEliminar={(id) => {
                    if (onEliminar) onEliminar(id);
                }}
            />
        </>
    );
};

export default ViewInfo;
