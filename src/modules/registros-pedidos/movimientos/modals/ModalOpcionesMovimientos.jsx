import React from 'react';
import ModalDesplegable from '../../../../components/common/modals/ModalDesplegable';
import { useNavigate } from 'react-router-dom';

const ModalOpcionesMovimientos = ({ isOpen, onClose }) => {
    const navigate = useNavigate();

    if (!isOpen) return null;

    const handleSelect = (route) => {
        navigate(route);
    };

    const options = [
        { label: 'Almacén', icon: 'store', onClick: () => handleSelect('/movimientos/almacen') },
        { label: 'Materia Prima', icon: 'leaf', onClick: () => handleSelect('/movimientos/acopio') }
    ];

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Seleccionar Movimiento"
            options={options}
        />
    );
};

export default ModalOpcionesMovimientos;
