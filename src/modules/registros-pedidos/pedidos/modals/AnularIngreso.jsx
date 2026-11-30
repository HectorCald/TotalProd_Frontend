import React, { useState } from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import { useToast } from '../../../../context/ToastContext';
import pedidosAlmacenService from '../../../../services/pedidosAlmacenService';
import movimientosAlmacenService from '../../../../services/movimientosAlmacenService';
import Mensaje from '../../../../components/common/outputs/Mensaje';

const AnularIngreso = ({ isOpen, setIsOpen, pedido, onAnulado }) => {
    const { showSuccess, showDanger } = useToast();
    const [loading, setLoading] = useState(false);

    const handleConfirm = async () => {
        if (!pedido) return;

        try {
            setLoading(true);

            const movimientoEntradaId = pedido.movimiento_entrada_id;

            // 1) PRIMERO: Cambiar estado del pedido a Entregado y limpiar movimiento_entrada_id
            const cambiarEstadoResponse = await pedidosAlmacenService.updateEstado(pedido.id, 'Entregado', undefined, undefined, null);
            if (!cambiarEstadoResponse.success) {
                showDanger('Error', 'Error al cambiar estado del pedido: ' + cambiarEstadoResponse.message);
                setLoading(false);
                return;
            }

            // 2) SEGUNDO: Anular el movimiento usando anular
            if (movimientoEntradaId) {
                const anularResponse = await movimientosAlmacenService.anular(movimientoEntradaId);
                if (!anularResponse.success && !(anularResponse.message && anularResponse.message.includes('anulado'))) {
                    showDanger('Error', 'Error al anular el ingreso: ' + anularResponse.message);
                    setLoading(false);
                    return;
                }
            }

            // 3) TERCERO: Eliminar el movimiento completamente
            if (movimientoEntradaId) {
                const eliminarMovimientoResponse = await movimientosAlmacenService.delete(movimientoEntradaId);
                if (!eliminarMovimientoResponse.success && !(eliminarMovimientoResponse.message && (eliminarMovimientoResponse.message.includes('no encontrado') || eliminarMovimientoResponse.message.includes('no existe')))) {
                    showDanger('Error', 'Error al eliminar el ingreso: ' + eliminarMovimientoResponse.message);
                    setLoading(false);
                    return;
                }
            }

            showSuccess('Éxito', 'Ingreso anulado correctamente');
            setIsOpen(false);

            const pedidoActualizado = cambiarEstadoResponse.data || { ...pedido, estado: 'Entregado', movimiento_entrada_id: null };

            if (onAnulado) {
                onAnulado(pedidoActualizado);
            }

        } catch (error) {
            console.error('Error al anular ingreso:', error);
            showDanger('Error', 'Error al anular ingreso');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (loading) return;
        setIsOpen(false);
    };

    if (!pedido && isOpen) return null;

    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={handleClose}
            title="Anular Ingreso"
            mensaje="¿Anular el ingreso de este pedido?"
            detalle={
                <div style={{ marginTop: '10px', width: '100%' }}>
                    <Mensaje 
                        type="warning" 
                        message="Se descontarán del stock los productos ingresados y se eliminará el movimiento de entrada." 
                    />
                </div>
            }
            confirmText="Anular ingreso"
            confirmColorClass="btn-warning"
            onConfirm={handleConfirm}
            loading={loading}
            disableClose={loading}
            segundosDisabled={5}
            contentStyle={{ paddingBlock: 0 }}
        />
    );
};

export default AnularIngreso;
