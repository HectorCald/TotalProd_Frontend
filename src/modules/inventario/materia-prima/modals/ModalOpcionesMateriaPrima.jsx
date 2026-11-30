import React from 'react';
import ModalDesplegable from '../../../../components/common/modals/ModalDesplegable';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../../../context/UserContext';
import { useEmployee } from '../../../../context/EmployeeContext';

const ModalOpcionesMateriaPrima = ({ isOpen, onClose }) => {
    const navigate = useNavigate();

    const { user: userInfo } = useUser();
    const { employee: employeeInfo } = useEmployee();
    const isEmployee = !!employeeInfo;
    const usuario = userInfo || employeeInfo;

    if (!isOpen) return null;

    const handleSelect = (route) => {
        navigate(route);
    };

    const hasAccess = (subKey) => {
        if (!isEmployee) return true;
        if (!usuario?.modules) return false;
        return usuario.modules.some(m => m.modulos?.clave === 'materia_prima' && m.name === subKey);
    };

    const options = [
        hasAccess('realizar_entradas') && { label: 'Nuevo Ingreso', icon: 'box', onClick: () => handleSelect('/materia-prima/entradas') },
        hasAccess('realizar_salidas') && { label: 'Nueva Salida', icon: 'cart', onClick: () => handleSelect('/materia-prima/salidas') },
        hasAccess('realizar_pedidos') && { label: 'Nuevo Pedido', icon: 'shopping-bag', onClick: () => handleSelect('/materia-prima/pedidos') },
        hasAccess('gestionar') && { label: 'Inventario', icon: 'package', onClick: () => handleSelect('/materia-prima/gestionar') }
    ].filter(Boolean);

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Opciones de Materia Prima"
            options={options}
        />
    );
};

export default ModalOpcionesMateriaPrima;
