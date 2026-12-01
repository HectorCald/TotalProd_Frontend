import React, { useState, useEffect } from 'react';
import PersonView from '../../../../components/views/PersonView';
import SeleccionarUbicacionModal from '../../../principal/ruta-comercial/modals/SeleccionarUbicacionModal';
import Doots from '../../../../components/common/widgets/Doots';
import { useToast } from '../../../../context/ToastContext';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import deudasService from '../../../../services/deudasService';
import { normalizeWhatsAppPhone } from '../../../../utils/phoneUtils';

const hasValidUbicacion = (loc) => {
    if (!loc) return false;
    if (typeof loc === 'object') {
        const lat = Number(loc.x ?? loc.lat);
        const lng = Number(loc.y ?? loc.lng);
        return (
            (loc.x !== undefined || loc.lat !== undefined) &&
            (loc.y !== undefined || loc.lng !== undefined) &&
            !Number.isNaN(lat) &&
            !Number.isNaN(lng)
        );
    }
    const clean = String(loc).trim();
    if (!clean || clean === 'null' || clean === 'undefined') return false;
    const parts = clean.replace(/[()]/g, '').split(',').map((p) => Number(p.trim()));
    return parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1]);
};

const parseDescriptionLocation = (desc) => {
    if (!desc || !String(desc).trim()) return null;
    const parts = String(desc)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

    if (parts.length >= 3) {
        return {
            pais: parts[parts.length - 1],
            ciudad: parts[parts.length - 2],
            direccion: parts.slice(0, -2).join(', '),
        };
    }

    if (parts.length === 2) {
        return {
            pais: parts[1],
            ciudad: parts[0],
            direccion: '--',
        };
    }

    return {
        pais: 'Bolivia',
        ciudad: '--',
        direccion: parts[0],
    };
};

const ViewInfo = ({ isOpen, onClose, cliente, onEdit, onDelete, showActions = false }) => {
    const [isMapModalOpen, setIsMapModalOpen] = useState(false);
    const [saldosCache, setSaldosCache] = useState({});
    const { showSuccess, showWarning } = useToast();
    const { formatPrice } = useFormatNumber();

    const clienteId = cliente?.id;
    const hasCachedSaldo = Boolean(clienteId && Object.prototype.hasOwnProperty.call(saldosCache, clienteId));
    const saldoPendiente = hasCachedSaldo ? saldosCache[clienteId] : 0;
    const showSaldoLoader = Boolean(isOpen && clienteId && !hasCachedSaldo);

    useEffect(() => {
        if (!isOpen) {
            setIsMapModalOpen(false);
            return;
        }

        if (!clienteId) {
            return;
        }

        let active = true;

        deudasService.getSaldoPendienteByCliente(clienteId)
            .then((res) => {
                if (!active) return;
                const saldo = res?.success && res?.data
                    ? (parseFloat(res.data.saldo_pendiente) || 0)
                    : null;
                if (saldo !== null) {
                    setSaldosCache((prev) => ({
                        ...prev,
                        [clienteId]: saldo
                    }));
                } else {
                    setSaldosCache((prev) => (
                        Object.prototype.hasOwnProperty.call(prev, clienteId)
                            ? prev
                            : { ...prev, [clienteId]: 0 }
                    ));
                }
            })
            .catch(() => {
                if (!active) return;
                setSaldosCache((prev) => (
                    Object.prototype.hasOwnProperty.call(prev, clienteId)
                        ? prev
                        : { ...prev, [clienteId]: 0 }
                ));
            });

        return () => {
            active = false;
        };
    }, [isOpen, clienteId]);

    if (!cliente) return null;

    const isActive = cliente.is_active !== false;
    const totalOrders = Number(cliente.total_orders) || 0;

    const phoneInfo = normalizeWhatsAppPhone(cliente.phone, 'El cliente no tiene un número de teléfono registrado.');
    const hasLocation = hasValidUbicacion(cliente.location);
    const ubicacionSeparada = parseDescriptionLocation(cliente.description_location);
    const notesText = cliente.description && String(cliente.description).trim() && cliente.description !== '--'
        ? String(cliente.description).trim()
        : '';

    const handleOpenWhatsApp = () => {
        if (!phoneInfo.valid) {
            showWarning(null, phoneInfo.reason);
            return;
        }
        window.open(`https://wa.me/${phoneInfo.waNumber}`, '_blank', 'noopener,noreferrer');
    };

    const handleOpenMap = () => {
        if (!hasLocation) {
            showWarning(null, 'Este cliente no tiene una ubicación registrada en el mapa');
            return;
        }
        setIsMapModalOpen(true);
    };

    const contactItems = [];
    if (cliente.phone && String(cliente.phone).trim()) {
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

    if (cliente.email && String(cliente.email).trim()) {
        contactItems.push({
            icon: 'envelope',
            label: 'Correo Electrónico',
            value: cliente.email,
            copyable: true,
            onCopy: () => showSuccess(null, 'Correo copiado')
        });
    }

    const menuOptions = [
        hasLocation && {
            label: 'Ver en mapa',
            icon: 'map',
            onClick: handleOpenMap
        },
        onDelete && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => onDelete(cliente)
        }
    ].filter(Boolean);

    const feeNum = Number(cliente.fee ?? cliente.Fee) || 0;
    const roundedFee = Math.round(feeNum * 100) / 100;
    const formattedFee = `${String(roundedFee).replace('.', ',')}%`;

    const metrics = [
        {
            label: 'Pedidos',
            value: totalOrders,
            valueTone: 'primary'
        },
        {
            label: 'Deuda',
            value: showSaldoLoader
                ? <Doots size={7} gap={5} />
                : `Bs. ${formatPrice(saldoPendiente)}`,
            mono: true,
            valueTone: 'primary'
        },
        {
            label: '% Descuento',
            value: formattedFee,
            valueTone: 'primary'
        }
    ];

    return (
        <>
            <PersonView
                isOpen={isOpen && !isMapModalOpen}
                onClose={onClose}
                width="420px"
                statusText={isActive ? 'Activo' : 'Inactivo'}
                statusType={isActive ? 'success' : 'error'}
                title={cliente.name || 'Sin nombre'}
                metrics={metrics}
                infoSection={{
                    title: 'INFORMACIÓN',
                    actionLabel: 'Ver en mapa',
                    onAction: handleOpenMap,
                    items: contactItems,
                    columns: 1,
                    fields: [
                        {
                            label: 'País / Ciudad',
                            value: ubicacionSeparada
                                ? `${ubicacionSeparada.pais} • ${ubicacionSeparada.ciudad}`
                                : 'No registrada'
                        },
                        {
                            label: 'Dirección Específica',
                            value: ubicacionSeparada?.direccion && ubicacionSeparada.direccion !== '--'
                                ? ubicacionSeparada.direccion
                                : (hasLocation ? 'Ubicación seleccionada en el mapa' : 'Sin dirección específica registrada')
                        }
                    ]
                }}
                notesSection={{
                    title: 'NOTAS / OBSERVACIONES',
                    text: notesText,
                    emptyText: 'Sin notas ni observaciones registradas.'
                }}
                primaryButtonLabel="Editar"
                primaryButtonIcon="edit"
                onPrimaryClick={() => {
                    if (onEdit) onEdit(cliente);
                }}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                showActions={showActions}
            />

            <SeleccionarUbicacionModal
                isOpen={isMapModalOpen}
                onClose={() => setIsMapModalOpen(false)}
                initialLocation={cliente.location}
                initialDescription={cliente.description_location || ''}
                readOnly={true}
                title={`Ubicación de ${cliente.name || 'Cliente'}`}
            />
        </>
    );
};

export default ViewInfo;
