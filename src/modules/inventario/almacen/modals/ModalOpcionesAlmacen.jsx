import React from 'react';
import ModalDesplegable from '../../../../components/common/modals/ModalDesplegable';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../../../context/UserContext';
import { useEmployee } from '../../../../context/EmployeeContext';

const ModalOpcionesAlmacen = ({ isOpen, onClose }) => {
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
        return usuario.modules.some(m => m.modulos?.clave === 'almacen_general' && m.name === subKey);
    };

    const options = [
        hasAccess('realizar_salidas') && { label: 'Venta', icon: 'cart', onClick: () => handleSelect('/almacen/salidas') },
        hasAccess('realizar_entradas') && { label: 'Nuevo Ingreso', icon: 'box', onClick: () => handleSelect('/almacen/entradas') },
        hasAccess('realizar_pedidos') && { label: 'Nuevo Pedido', icon: 'shopping-bag', onClick: () => handleSelect('/almacen/pedidos') },
        hasAccess('cotizar') && { label: 'Nueva Cotización', icon: 'file', onClick: () => handleSelect('/almacen/cotizar') },
        hasAccess('gestionar') && { label: 'Inventario', icon: 'package', onClick: () => handleSelect('/almacen/gestionar') }
    ].filter(Boolean);

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Opciones de Almacén General"
            options={options}
        />
    );
};

export default ModalOpcionesAlmacen;
