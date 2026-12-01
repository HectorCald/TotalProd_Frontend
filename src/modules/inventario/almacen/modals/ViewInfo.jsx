import React, { useState, useEffect } from 'react';
import PersonView from '../../../../components/views/PersonView';
import { useToast } from '../../../../context/ToastContext';
import useFormatNumber from '../../../../hooks/useFormatNumber';
import { useUser } from '../../../../context/UserContext';
import { isSoloVentas } from '../../../../utils/empresaHelper';
import AgregarEditarProducto from './AgregarEditarProducto';
import EliminarProducto from './EliminarProducto';
import { formatRecetaCantidad, renderDropdownListCard } from '../../utils/productViewHelpers';

const ViewInfo = ({ isOpen, onClose, producto: propsProducto, onEdit, onDelete, onGuardar, onEliminar, readOnly, showActions = false }) => {
    const { showSuccess } = useToast();
    const { formatPrice } = useFormatNumber();
    const { user } = useUser();
    const soloVentas = isSoloVentas(user);

    const [isEditarOpen, setIsEditarOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [producto, setProducto] = useState(propsProducto);

    useEffect(() => {
        setProducto(propsProducto);
    }, [propsProducto]);

    const handleProductoGuardado = (nuevoProducto) => {
        setProducto((prev) => ({ ...prev, ...nuevoProducto }));
        if (onGuardar) onGuardar(nuevoProducto);
        if (onEdit) onEdit(nuevoProducto);
    };

    const handleProductoEliminado = (id) => {
        setIsEliminarOpen(false);
        onClose();
        if (onEliminar) onEliminar(id);
        if (onDelete) onDelete(id);
    };

    if (!producto) return null;

    const currentEmpresaId = user?.empresa_id || localStorage.getItem('empresa_id');
    const isProductReadOnly = Boolean(readOnly || (
        producto.empresa_id &&
        currentEmpresaId &&
        String(producto.empresa_id) !== String(currentEmpresaId)
    ));

    const stockVal = producto.stock !== undefined && producto.stock !== null ? Number(producto.stock) : 0;
    const stockMinimo = producto.stock_minimo !== undefined && producto.stock_minimo !== null ? Number(producto.stock_minimo) : 0;
    const grupSize = Number(producto.grup) || 0;
    const tieneAgrupacion = grupSize > 0;
    const gruposCompletos = tieneAgrupacion ? Math.floor(stockVal / grupSize) : 0;
    const unidadesRestantes = tieneAgrupacion
        ? Math.round((stockVal - gruposCompletos * grupSize) * 1000) / 1000
        : 0;
    const gruposTexto = unidadesRestantes > 0
        ? `${gruposCompletos} grup. y ${unidadesRestantes} ud`
        : `${gruposCompletos} grup.`;
    const stockRows = tieneAgrupacion
        ? [
            { label: 'Stock unidades', value: `${stockVal} ud` },
            { label: 'Grupos', value: gruposTexto }
        ]
        : [];

    let statusText = 'Disponible';
    let statusType = 'success';
    if (stockVal <= 0) {
        statusText = 'Sin stock';
        statusType = 'error';
    } else if (stockMinimo > 0 && stockVal <= stockMinimo) {
        statusText = 'Stock bajo';
        statusType = 'warning';
    }

    const categoryText = (producto.category_names && producto.category_names.length > 0)
        ? producto.category_names.join(', ')
        : (producto.category_name || '');

    const rawPrecios = Array.isArray(producto.price_product) ? producto.price_product : [];
    const precioRows = rawPrecios.map((p) => ({
        label: p.prices_types?.name || 'Precio',
        value: `Bs. ${formatPrice(p.valor !== undefined && p.valor !== null && p.valor !== '' ? p.valor : 0)}`
    }));

    const recetas = !soloVentas && Array.isArray(producto.recetas) ? producto.recetas : [];
    const recetaDetalles = recetas.length > 0 && Array.isArray(recetas[0].recetas_detalle)
        ? recetas[0].recetas_detalle
        : [];
    const tieneReceta = recetaDetalles.length > 0;
    const recetaRows = recetaDetalles.map((d) => ({
        label: d.products_acopio?.name || 'Ingrediente',
        value: formatRecetaCantidad(d)
    }));

    const metrics = [
        {
            label: 'Precios',
            value: precioRows.length,
            valueTone: 'primary',
            onClick: () => {},
            dropdown: {
                position: 'bottom',
                align: 'start',
                minWidth: 230,
                maxWidth: 300,
                customContent: renderDropdownListCard(
                    'PRECIOS DEL PRODUCTO',
                    precioRows,
                    'Sin precios registrados'
                )
            }
        },
        {
            label: 'Stock',
            value: stockVal,
            valueTone: stockVal <= 0 ? 'error' : 'primary',
            ...(tieneAgrupacion ? {
                onClick: () => {},
                dropdown: {
                    position: 'bottom',
                    align: soloVentas ? 'end' : 'center',
                    minWidth: 230,
                    maxWidth: 300,
                    customContent: renderDropdownListCard(
                        'DETALLE DE STOCK',
                        stockRows,
                        'Sin stock registrado'
                    )
                }
            } : {})
        },
        !soloVentas && {
            label: 'Receta',
            value: tieneReceta ? 'Sí' : 'No',
            valueTone: tieneReceta ? 'primary' : undefined,
            ...(tieneReceta ? {
                onClick: () => {},
                dropdown: {
                    position: 'bottom',
                    align: 'end',
                    minWidth: 240,
                    maxWidth: 310,
                    customContent: renderDropdownListCard(
                        'RECETA DEL PRODUCTO',
                        recetaRows,
                        'Sin receta registrada'
                    )
                }
            } : {})
        }
    ].filter(Boolean);

    const contactItems = [];
    if (producto.codigo_barras && String(producto.codigo_barras).trim()) {
        contactItems.push({
            label: 'Código de Barras',
            value: String(producto.codigo_barras).trim(),
            copyable: true,
            copyValue: String(producto.codigo_barras).trim(),
            onCopy: () => showSuccess(null, 'Código copiado')
        });
    }

    const infoFields = [
        {
            label: 'Categoría',
            value: categoryText || 'Sin categoría'
        },
        {
            label: 'Stock Mínimo',
            value: stockMinimo
        }
    ];

    if (producto.grup && Number(producto.grup) > 0) {
        infoFields.push({
            label: 'Agrupación',
            value: `Se agrupa en ${producto.grup}`
        });
    }

    if (producto.costo_produccion !== undefined && producto.costo_produccion !== null) {
        infoFields.push({
            label: 'Costo de Compra',
            value: `Bs. ${formatPrice(producto.costo_produccion)}`
        });
    }

    const menuOptions = !isProductReadOnly
        ? [
            {
                label: 'Eliminar',
                icon: 'trash',
                onClick: () => setIsEliminarOpen(true)
            }
        ]
        : [];

    return (
        <>
            <PersonView
                isOpen={isOpen && !isEliminarOpen}
                onClose={onClose}
                width="420px"
                avatarIcon="package"
                statusText={statusText}
                statusType={statusType}
                title={producto.name || 'Sin nombre'}
                subtitle={categoryText || undefined}
                metrics={metrics}
                infoSection={{
                    title: 'INFORMACIÓN DEL PRODUCTO',
                    items: contactItems,
                    columns: 2,
                    fields: infoFields
                }}
                notesSection={{
                    title: 'DESCRIPCIÓN',
                    text: producto.description ? String(producto.description).trim() : '',
                    emptyText: 'Sin descripción registrada.'
                }}
                primaryButtonLabel={!isProductReadOnly ? 'Editar' : undefined}
                primaryButtonIcon="edit"
                onPrimaryClick={() => setIsEditarOpen(true)}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                showActions={showActions}
            />

            <AgregarEditarProducto
                isOpen={isEditarOpen}
                onClose={() => setIsEditarOpen(false)}
                productoSeleccionado={producto}
                onGuardar={handleProductoGuardado}
            />

            <EliminarProducto
                isOpen={isEliminarOpen}
                onClose={() => setIsEliminarOpen(false)}
                productoSeleccionado={producto}
                onEliminar={handleProductoEliminado}
            />
        </>
    );
};

export default ViewInfo;
