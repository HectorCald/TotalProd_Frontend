import React, { useState, useEffect } from 'react';
import ModalLateral from '../../../../components/common/modals/ModalLateral';
import Input from '../../../../components/common/inputs/Input';
import Mensaje from '../../../../components/common/outputs/Mensaje';
import { useToast } from '../../../../context/ToastContext';
import pedidosAlmacenService from '../../../../services/pedidosAlmacenService';

const VincularSalida = ({ isOpen, onClose, pedido, onVinculado }) => {
    const { showSuccess, showDanger } = useToast();
    const [codigo, setCodigo] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setCodigo('');
            setError(false);
        }
    }, [isOpen]);

    const handleClose = () => {
        if (loading) return;
        onClose();
    };

    const handleConfirm = async () => {
        const codigoLimpio = codigo.trim();
        if (!codigoLimpio) {
            setError(true);
            return;
        }

        if (!pedido?.id) return;

        setError(false);
        setLoading(true);
        try {
            const response = await pedidosAlmacenService.vincularSalida(pedido.id, codigoLimpio);
            if (response.success) {
                showSuccess(null, response.message || 'Salida vinculada correctamente');
                if (onVinculado && response.data) {
                    onVinculado(response.data);
                }
                onClose();
            } else {
                showDanger(null, response.message || 'No se pudo vincular la salida');
            }
        } catch (err) {
            showDanger(null, 'Revisa tu conexión a internet');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ModalLateral
            isOpen={isOpen}
            onClose={handleClose}
            title="Vincular Salida"
            confirmText="Vincular"
            onConfirm={handleConfirm}
            loading={loading}
            disableClose={loading}
            overlayStyle={{ zIndex: 10020 }}
        >
            <Input
                tipo="text"
                required={true}
                label="Código del movimiento"
                placeholder="Ej: MAV-AB123"
                value={codigo}
                onChange={(e) => {
                    setCodigo(e.target.value);
                    setError(false);
                }}
                readOnly={loading}
                error={error}
                onClearError={() => setError(false)}
            />

            <Mensaje
                type="info"
                message="Ingresa el código del movimiento de salida ya registrado para vincularlo a este pedido y marcarlo como entregado."
            />
        </ModalLateral>
    );
};

export default VincularSalida;
