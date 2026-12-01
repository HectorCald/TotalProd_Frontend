import React from 'react';
import ModalDesplegable from '../../../modals/ModalDesplegable';

const SelectTipoFecha = ({ isOpen, onClose, onSelect }) => {
    const handleSelect = (tipo) => {
        onSelect(tipo);
        onClose();
    };

    const options = [
        { label: 'Diario', onClick: () => handleSelect('diario') },
        { label: 'Semanal', onClick: () => handleSelect('semanal') },
        { label: 'Mensual', onClick: () => handleSelect('mensual') },
        { label: 'Anual', onClick: () => handleSelect('anual') },
        { label: 'Fecha personalizada', onClick: () => handleSelect('personalizada') }
    ];

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Seleccionar Tipo de Fecha"
            options={options}
        />
    );
};

export default SelectTipoFecha;
