import React from 'react';
import PersonView from '../../../../../components/views/PersonView';
import { useToast } from '../../../../../context/ToastContext';
import { normalizeWhatsAppPhone } from '../../../../../utils/phoneUtils';

const ViewInfo = ({ isOpen, onClose, personal, onEdit, onResetPassword, onDelete, showActions = false }) => {
    const { showSuccess, showWarning } = useToast();

    if (!personal) return null;

    const isActive = personal.is_active !== false;
    const fullName = `${personal.first_name || ''} ${personal.last_name || ''}`.trim() || 'Sin nombre';
    const rawEmail = personal.email || personal.codigo;
    const email = rawEmail && rawEmail !== '--' ? String(rawEmail).trim() : '';
    const rawCargo = personal.cargo || personal.cargos?.name;
    const cargo = rawCargo && rawCargo !== '--' ? String(rawCargo).trim() : 'Sin cargo';
    const sucursalNombre = personal.sucursal?.name || personal.sucursal_nombre || 'Sin sucursal';
    const reportaA = personal.reporta_a || personal.superior_inmediato;

    const hasPhone = Boolean(personal.phone && String(personal.phone).trim() && personal.phone !== '--');
    const phoneInfo = hasPhone
        ? normalizeWhatsAppPhone(personal.phone, 'El personal no tiene un número de teléfono válido.')
        : null;

    const handleOpenWhatsApp = () => {
        if (!phoneInfo?.valid) {
            showWarning(null, phoneInfo?.reason || 'Número de teléfono no válido.');
            return;
        }
        window.open(`https://wa.me/${phoneInfo.waNumber}`, '_blank', 'noopener,noreferrer');
    };

    const contactItems = [
        {
            label: 'Correo Electrónico',
            value: email || 'Sin correo registrado',
            copyable: Boolean(email),
            copyValue: email,
            onCopy: () => showSuccess(null, 'Correo copiado')
        }
    ];

    if (hasPhone && phoneInfo) {
        contactItems.push({
            label: 'Teléfono Celular',
            value: phoneInfo.display,
            copyable: true,
            copyValue: phoneInfo.display,
            onCopy: () => showSuccess(null, 'Teléfono copiado'),
            actions: [
                {
                    icon: 'whatsapp',
                    tooltip: 'WhatsApp',
                    tone: 'whatsapp',
                    onClick: handleOpenWhatsApp
                }
            ]
        });
    } else {
        contactItems.push({
            label: 'Teléfono Celular',
            value: 'No registrado',
            copyable: false
        });
    }

    const infoFields = [
        {
            label: 'Sucursal',
            value: sucursalNombre
        }
    ];

    if (reportaA && reportaA !== 'No asignado' && reportaA !== '--') {
        infoFields.push({
            label: 'Reporta a',
            value: reportaA
        });
    }

    const permisos = personal.permisos || {};
    const allPermissions = [
        { label: 'Crear', active: Boolean(permisos.crear) },
        { label: 'Editar', active: Boolean(permisos.editar) },
        { label: 'Eliminar', active: Boolean(permisos.eliminar) },
        { label: 'Anular', active: Boolean(permisos.anular) },
        { label: 'Reemplazar', active: Boolean(permisos.reemplazar) },
        { label: 'Información', active: Boolean(permisos.info), hidden: true },
        { label: 'Sucursales', active: Boolean(permisos.sucursales) }
    ];
    const visiblePermissions = allPermissions.filter((p) => !p.hidden);
    const totalPermissions = visiblePermissions.length;
    const activePermissionsCount = visiblePermissions.filter((p) => p.active).length;

    const menuOptions = [
        onResetPassword && {
            label: 'Resetear contraseña',
            icon: 'key',
            onClick: () => onResetPassword(personal)
        },
        onDelete && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => onDelete(personal)
        }
    ].filter(Boolean);

    return (
        <PersonView
            isOpen={isOpen}
            onClose={onClose}
            width="420px"
            showMetrics={false}
            statusText={isActive ? 'Activo' : 'Inactivo'}
            statusType={isActive ? 'success' : 'error'}
            title={fullName}
            subtitle={cargo !== 'Sin cargo' ? cargo : undefined}
            infoSection={{
                title: 'INFORMACIÓN DEL PERSONAL',
                items: contactItems,
                columns: 1,
                fields: infoFields
            }}
            extraSections={[
                {
                    title: 'PERMISOS',
                    badge: {
                        label: `${activePermissionsCount}/${totalPermissions} activos`,
                        type: activePermissionsCount > 0 ? 'primary' : 'muted'
                    },
                    groups: [
                        {
                            columns: 3,
                            items: allPermissions
                        }
                    ]
                }
            ]}
            primaryButtonLabel="Editar"
            primaryButtonIcon="edit"
            onPrimaryClick={() => {
                if (onEdit) onEdit(personal);
            }}
            menuIcon="dots-vertical-rounded"
            menuOptions={menuOptions}
            menuPosition="top"
            menuAlign="end"
            showActions={showActions}
        />
    );
};

export default ViewInfo;
