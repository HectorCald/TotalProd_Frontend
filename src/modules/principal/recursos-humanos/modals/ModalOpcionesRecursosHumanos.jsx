import React from 'react';
import ModalDesplegable from '../../../../components/common/modals/ModalDesplegable';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../../../context/UserContext';
import { useEmployee } from '../../../../context/EmployeeContext';
import { useToast } from '../../../../context/ToastContext';

const ModalOpcionesRecursosHumanos = ({ isOpen, onClose }) => {
    const navigate = useNavigate();
    const { showWarning } = useToast();

    const { user: userInfo } = useUser();
    const { employee: employeeInfo } = useEmployee();
    const isEmployee = !!employeeInfo;
    const usuario = userInfo || employeeInfo;

    if (!isOpen) return null;

    const handleSelect = (route, isBuilding) => {
        if (isBuilding) {
            showWarning('En reparación', 'Este módulo está en reparación');
            return;
        }
        navigate(route);
    };

    const hasAccess = (subKey) => {
        if (!isEmployee) return true;
        if (!usuario?.modules) return false;
        return usuario.modules.some(m => m.modulos?.clave === 'recursos_humanos' && m.name === subKey);
    };

    const options = [
        hasAccess('personal') && {
            label: 'Personal',
            icon: 'user',
            onClick: () => handleSelect('/recursos-humanos/personal', false)
        },
        hasAccess('organigrama') && {
            label: 'Organigrama',
            icon: 'sitemap',
            onClick: () => handleSelect('/recursos-humanos/organigrama', false)
        }
    ].filter(Boolean);

    return (
        <ModalDesplegable
            isOpen={isOpen}
            onClose={onClose}
            title="Opciones de Recursos Humanos"
            options={options}
        />
    );
};

export default ModalOpcionesRecursosHumanos;
