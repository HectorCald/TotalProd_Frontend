import React from 'react';
import ModalDesplegable from '../../../../components/common/modals/ModalDesplegable';
import { useNavigate } from 'react-router-dom';

const ModalOpcionesPedidos = ({ isOpen, onClose }) => {
    const navigate = useNavigate();

    if (!isOpen) return null;

    const handleSelect = (route) => {
        navigate(route);
    };

    const options = [
        { label: 'Almacén', icon: 'store', onClick: () => handleSelect('/pedidos/almacen') },
        { label: 'Materia Prima', icon: 'leaf', onClick: () => handleSelect('/pedidos/acopio') }
    ];

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Seleccionar Pedido"
            options={options}
        />
    );
};

export default ModalOpcionesPedidos;
