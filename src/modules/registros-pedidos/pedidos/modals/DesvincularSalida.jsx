import React, { useState } from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import { useToast } from '../../../../context/ToastContext';
import pedidosAlmacenService from '../../../../services/pedidosAlmacenService';
import Mensaje from '../../../../components/common/outputs/Mensaje';

const DesvincularSalida = ({ isOpen, setIsOpen, pedido, onDesvinculado }) => {
    const { showSuccess, showDanger } = useToast();
    const [loading, setLoading] = useState(false);

    const handleConfirm = async () => {
        if (!pedido?.id) return;

        try {
            setLoading(true);
            const response = await pedidosAlmacenService.desvincularSalida(pedido.id);

            if (response.success) {
                showSuccess(null, response.message || 'Salida desvinculada correctamente');
                setIsOpen(false);
                if (onDesvinculado && response.data) {
                    onDesvinculado(response.data);
                }
            } else {
                showDanger(null, response.message || 'No se pudo desvincular la salida');
            }
        } catch (error) {
            showDanger(null, 'Revisa tu conexión a internet');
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
            title="Desvincular Salida"
            mensaje="¿Desvincular la salida de este pedido?"
            detalle={
                <div style={{ marginTop: '10px', width: '100%' }}>
                    <Mensaje
                        type="info"
                        message="El pedido volverá a estado Pendiente y el movimiento de salida se mantendrá sin anular ni eliminar."
                    />
                </div>
            }
            confirmText="Desvincular"
            confirmColorClass="btn-warning"
            onConfirm={handleConfirm}
            loading={loading}
            disableClose={loading}
            contentStyle={{ paddingBlock: 0 }}
        />
    );
};

export default DesvincularSalida;
