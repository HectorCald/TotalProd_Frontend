import React, { useState, useEffect, useCallback } from 'react';
import { BoxIcon } from 'boxicons-react';
import PersonView from '../../../../components/views/PersonView';
import Doots from '../../../../components/common/widgets/Doots';
import MenuDesplegable from '../../../../components/common/widgets/MenuDesplegable';
import Boton from '../../../../components/common/botones/Boton';
import { useToast } from '../../../../context/ToastContext';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import gastosService from '../../../../services/gastosService';
import proveedorService from '../../../../services/proveedorService';
import { normalizeWhatsAppPhone } from '../../../../utils/phoneUtils';

const RatingStars = ({ value = 0 }) => {
    const rating = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                lineHeight: 1
            }}
            aria-label={`Calificación ${rating} de 5 estrellas`}
            title={`${rating} / 5`}
        >
            {[0, 1, 2, 3, 4].map((index) => {
                const isFilled = index < rating;
                return (
                    <BoxIcon
                        key={index}
                        name="star"
                        solid={isFilled}
                        size={14}
                        color={isFilled ? 'var(--warning-color, #fb8713)' : '#cbd5e1'}
                    />
                );
            })}
        </span>
    );
};

const formatKg = (kg) => {
    const num = Number(kg) || 0;
    return Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(2))).replace('.', ',');
};

const FormulaCompraItem = ({ item, formatPrice }) => {
    const fechaLiteral = useFechaLiteral(item.fecha);

    return (
        <div
            style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #eef2f6',
                borderRadius: '8px',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
            }}
        >
            {fechaLiteral && (
                <span style={{
                    fontSize: '10.5px',
                    color: '#94a3b8',
                    lineHeight: 1.2
                }}>
                    {fechaLiteral}
                </span>
            )}
            <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '8px'
            }}>
                <span style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#0f172a',
                    lineHeight: 1.3,
                    wordBreak: 'break-word'
                }}>
                    {item.concepto}
                </span>
                <span style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: '#334155',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums'
                }}>
                    Bs. {formatPrice(item.valor_total)}
                </span>
            </div>

            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                paddingTop: '2px'
            }}>
                <span style={{
                    fontSize: '11px',
                    color: '#64748b',
                    fontVariantNumeric: 'tabular-nums'
                }}>
                    Bs. {formatPrice(item.valor_total)} ÷ {formatKg(item.cantidad_entregada)} kg
                </span>
                <span style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: 'var(--primary-color, #2dbea1)',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums'
                }}>
                    Bs. {formatPrice(item.costo_por_kilo)} / kg
                </span>
            </div>
        </div>
    );
};

const ViewInfo = ({ isOpen, onClose, proveedor, onEdit, onDelete, onProveedorUpdated, showActions = false }) => {
    const [totalesCache, setTotalesCache] = useState({});
    const [productosCache, setProductosCache] = useState({});
    const [formulasCache, setFormulasCache] = useState({});
    const rawCalificacion = Math.max(
        0,
        Math.min(5, Math.round(Number(proveedor?.calification ?? proveedor?.calificacion ?? 0) || 0))
    );
    const [calificacionActual, setCalificacionActual] = useState(rawCalificacion);
    const [draftCalification, setDraftCalification] = useState(rawCalificacion);
    const [updatingCalification, setUpdatingCalification] = useState(false);
    const { showSuccess, showWarning, showDanger } = useToast();
    const { formatPrice } = useFormatNumber();

    const proveedorId = proveedor?.id;

    useEffect(() => {
        setCalificacionActual(rawCalificacion);
        setDraftCalification(rawCalificacion);
    }, [proveedorId, rawCalificacion, isOpen]);
    const hasCachedTotal = Boolean(proveedorId && Object.prototype.hasOwnProperty.call(totalesCache, proveedorId));
    const totalCompras = hasCachedTotal ? totalesCache[proveedorId] : 0;
    const showComprasLoader = Boolean(isOpen && proveedorId && !hasCachedTotal);

    const hasCachedProductos = Boolean(proveedorId && Object.prototype.hasOwnProperty.call(productosCache, proveedorId));
    const totalProductos = hasCachedProductos ? productosCache[proveedorId] : 0;
    const showProductosLoader = Boolean(isOpen && proveedorId && !hasCachedProductos);

    const hasCachedFormulas = Boolean(proveedorId && Object.prototype.hasOwnProperty.call(formulasCache, proveedorId));
    const ultimasCompras = hasCachedFormulas ? formulasCache[proveedorId] : [];
    const showFormulasLoader = Boolean(proveedorId && !hasCachedFormulas);

    useEffect(() => {
        if (!isOpen || !proveedorId) {
            return;
        }

        let active = true;

        const updateNumberCache = (setter, value) => {
            if (!active) return;
            if (value !== null) {
                setter((prev) => ({
                    ...prev,
                    [proveedorId]: value
                }));
            } else {
                setter((prev) => (
                    Object.prototype.hasOwnProperty.call(prev, proveedorId)
                        ? prev
                        : { ...prev, [proveedorId]: 0 }
                ));
            }
        };

        gastosService.getTotalByProveedor(proveedorId)
            .then((res) => {
                const total = res?.success && res?.data
                    ? (parseFloat(res.data.total_compras) || 0)
                    : null;
                updateNumberCache(setTotalesCache, total);
            })
            .catch(() => updateNumberCache(setTotalesCache, null));

        proveedorService.getCantidadProductosByProveedor(proveedorId)
            .then((res) => {
                const qty = res?.success && res?.data
                    ? (parseInt(res.data.cantidad_productos, 10) || 0)
                    : null;
                updateNumberCache(setProductosCache, qty);
            })
            .catch(() => updateNumberCache(setProductosCache, null));

        return () => {
            active = false;
        };
    }, [isOpen, proveedorId]);

    const fetchUltimasCompras = useCallback(() => {
        if (!proveedorId) return;

        gastosService.getUltimasComprasAcopioByProveedor(proveedorId, 5)
            .then((res) => {
                if (res?.success && Array.isArray(res.data)) {
                    setFormulasCache((prev) => ({
                        ...prev,
                        [proveedorId]: res.data
                    }));
                } else {
                    setFormulasCache((prev) => (
                        Object.prototype.hasOwnProperty.call(prev, proveedorId)
                            ? prev
                            : { ...prev, [proveedorId]: [] }
                    ));
                }
            })
            .catch(() => {
                setFormulasCache((prev) => (
                    Object.prototype.hasOwnProperty.call(prev, proveedorId)
                        ? prev
                        : { ...prev, [proveedorId]: [] }
                ));
            });
    }, [proveedorId]);

    const handleFormulaOpenChange = useCallback((opened) => {
        if (opened) {
            fetchUltimasCompras();
        }
    }, [fetchUltimasCompras]);

    if (!proveedor) return null;

    const isActive = proveedor.is_active !== false;
    const phoneInfo = normalizeWhatsAppPhone(
        proveedor.phone,
        'El proveedor no tiene un número de teléfono registrado.'
    );
    const notesText = proveedor.description && String(proveedor.description).trim() && proveedor.description !== '--'
        ? String(proveedor.description).trim()
        : '';

    const handleUpdateCalification = async (closeMenu) => {
        if (!proveedor?.id || updatingCalification) return;
        setUpdatingCalification(true);
        try {
            const response = await proveedorService.update(proveedor.id, {
                name: proveedor.name,
                phone: proveedor.phone || '',
                description: proveedor.description || '',
                calification: draftCalification
            });

            if (response?.success) {
                const updatedCalification = response.data?.calification !== undefined
                    ? Math.max(0, Math.min(5, Math.round(Number(response.data.calification) || 0)))
                    : draftCalification;
                setCalificacionActual(updatedCalification);
                if (onProveedorUpdated) {
                    onProveedorUpdated(response.data || { ...proveedor, calification: updatedCalification });
                }
                if (typeof closeMenu === 'function') closeMenu();
                showSuccess(null, response.message || 'Calificación actualizada');
            } else {
                showDanger(null, response?.message || 'No se pudo actualizar la calificación');
            }
        } catch (error) {
            showDanger(null, 'Revisa tu conexión a internet');
        } finally {
            setUpdatingCalification(false);
        }
    };

    const handleOpenWhatsApp = () => {
        if (!phoneInfo.valid) {
            showWarning(null, phoneInfo.reason);
            return;
        }
        window.open(`https://wa.me/${phoneInfo.waNumber}`, '_blank', 'noopener,noreferrer');
    };

    const contactItems = [];
    if (proveedor.phone && String(proveedor.phone).trim()) {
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

    if (proveedor.email && String(proveedor.email).trim()) {
        contactItems.push({
            icon: 'envelope',
            label: 'Correo Electrónico',
            value: proveedor.email,
            copyable: true,
            onCopy: () => showSuccess(null, 'Correo copiado')
        });
    }

    const menuOptions = [
        onDelete && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => onDelete(proveedor)
        }
    ].filter(Boolean);

    const metrics = [
        {
            label: 'Compras',
            value: showComprasLoader
                ? <Doots size={7} gap={5} />
                : totalCompras,
            valueTone: 'primary'
        },
        {
            label: 'Productos',
            value: showProductosLoader
                ? <Doots size={7} gap={5} />
                : totalProductos,
            valueTone: 'primary'
        },
        {
            label: 'Calificación',
            value: <RatingStars value={calificacionActual} />,
            ...(showActions ? {
                onClick: () => setDraftCalification(calificacionActual),
                dropdown: {
                    position: 'bottom',
                    align: 'end',
                    minWidth: 230,
                    renderContent: (closeMenu) => (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '4px' }}>
                            <span style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                letterSpacing: '0.05em',
                                textTransform: 'uppercase',
                                color: '#94a3b8'
                            }}>
                                CALIFICACIÓN
                            </span>

                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                backgroundColor: '#f8fafc',
                                border: '1px solid #eef2f6',
                                borderRadius: '8px',
                                padding: '8px 10px'
                            }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    {[1, 2, 3, 4, 5].map((starValue) => {
                                        const isFilled = starValue <= draftCalification;
                                        return (
                                            <button
                                                key={starValue}
                                                type="button"
                                                disabled={updatingCalification}
                                                onClick={() => {
                                                    if (updatingCalification) return;
                                                    setDraftCalification((prev) => (prev === starValue ? 0 : starValue));
                                                }}
                                                style={{
                                                    border: 'none',
                                                    background: 'transparent',
                                                    padding: 0,
                                                    cursor: updatingCalification ? 'not-allowed' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    lineHeight: 1
                                                }}
                                                aria-label={`Calificar con ${starValue} estrellas`}
                                            >
                                                <BoxIcon
                                                    name="star"
                                                    solid={isFilled}
                                                    size={20}
                                                    color={isFilled ? 'var(--warning-color, #fb8713)' : '#cbd5e1'}
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                                <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--tertiary-color, #888)' }}>
                                    {draftCalification} / 5
                                </span>
                            </div>

                            <Boton
                                label="Actualizar"
                                className="btn-primary"
                                loading={updatingCalification}
                                onClick={() => handleUpdateCalification(closeMenu)}
                                style={{ width: '100%' }}
                            />
                        </div>
                    )
                }
            } : {})
        }
    ];

    const formulaContent = (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '250px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
                <span style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                    color: '#94a3b8'
                }}>
                    ÚLTIMAS 5 COMPRAS DE ACOPIO
                </span>
            </div>

            {showFormulasLoader ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '14px 8px' }}>
                    <Doots size={7} gap={5} />
                </div>
            ) : ultimasCompras.length === 0 ? (
                <div style={{
                    padding: '10px 6px',
                    fontSize: '12px',
                    color: '#94a3b8',
                    textAlign: 'center'
                }}>
                    Sin compras vinculadas a entradas de acopio
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {ultimasCompras.map((item) => (
                        <FormulaCompraItem
                            key={item.pedido_id || item.id}
                            item={item}
                            formatPrice={formatPrice}
                        />
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <PersonView
            isOpen={isOpen}
            onClose={onClose}
            width="420px"
            statusText={isActive ? 'Activo' : 'Inactivo'}
            statusType={isActive ? 'success' : 'error'}
            title={proveedor.name || 'Sin nombre'}
            metrics={metrics}
            infoSection={{
                title: 'INFORMACIÓN',
                actionNode: (
                    <MenuDesplegable
                        isLinkTrigger={true}
                        label="Ver fórmula"
                        customContent={formulaContent}
                        position="bottom"
                        align="end"
                        minWidth={280}
                        maxWidth={330}
                        onOpenChange={handleFormulaOpenChange}
                    />
                ),
                items: contactItems
            }}
            notesSection={{
                title: 'NOTAS / OBSERVACIONES',
                text: notesText,
                emptyText: 'Sin notas ni observaciones registradas.'
            }}
            primaryButtonLabel="Editar"
            primaryButtonIcon="edit"
            onPrimaryClick={() => {
                if (onEdit) onEdit(proveedor);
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
