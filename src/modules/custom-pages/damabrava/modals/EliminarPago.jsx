import React, { useState } from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import Mensaje from '../../../../components/common/outputs/Mensaje';
import { useToast } from '../../../../context/ToastContext';
import pagosDamabravaService from '../../../../services/pagosDamabravaService';

const EliminarPago = ({ isOpen, onClose, pago, onEliminar }) => {
    const { showSuccess, showDanger, showWarning } = useToast();
    const [loading, setLoading] = useState(false);

    const handleConfirm = async () => {
        if (!pago?.id) {
            showDanger('Error', 'ID de pago no válido');
            return;
        }

        setLoading(true);
        try {
            const response = await pagosDamabravaService.delete(pago.id);

            if (response.success) {
                if (onEliminar) onEliminar(pago.id);
                setLoading(false);
                onClose(true);
                showSuccess('Operación exitosa', response.message || 'Pago eliminado exitosamente.');
            } else {
                setLoading(false);
                showWarning('Operación fallida', response.message || 'Error al eliminar el pago.');
            }
        } catch (error) {
            setLoading(false);
            console.error('Error eliminando pago:', error);
            showDanger('Error de conexión', error.message || 'Error de conexión con el servidor');
        }
    };

    const handleClose = () => {
        if (loading) return;
        onClose();
    };

    if (!pago && isOpen) return null;

    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={handleClose}
            title="Eliminar Pago"
            mensaje="¿Eliminar este pago?"
            detalle="Esta acción no se puede deshacer."
            confirmText="Eliminar"
            confirmColorClass="btn-error"
            onConfirm={handleConfirm}
            loading={loading}
            disableClose={loading}
            contentStyle={{ paddingBlock: 0 }}
        >
            <Mensaje
                type="error"
                message="Se perderán los datos del pago y sus registros de producción asociados."
            />
        </ModalCentro>
    );
};

export default EliminarPago;
