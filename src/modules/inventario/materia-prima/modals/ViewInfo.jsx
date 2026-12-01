import React from 'react';
import PersonView from '../../../../components/views/PersonView';
import { formatRecetaCantidad, renderDropdownListCard } from '../../utils/productViewHelpers';

const formatMeasureQuantity = (rawValue, code = '') => {
    const num = rawValue !== undefined && rawValue !== null ? Number(rawValue) : 0;
    const safeNum = Number.isNaN(num) ? 0 : num;
    const rounded = Math.round(safeNum * 1000) / 1000;
    const formatted = Number.isInteger(rounded)
        ? String(rounded)
        : String(rounded).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
    return code ? `${formatted} ${code}` : formatted;
};

const ViewInfo = ({ isOpen, onClose, producto, onEdit, onDelete, showActions = false }) => {
    if (!producto) return null;

    const quantityVal = producto.quantity !== undefined && producto.quantity !== null ? Number(producto.quantity) : 0;
    const stockMinimo = producto.stock_minimo !== undefined && producto.stock_minimo !== null ? Number(producto.stock_minimo) : 0;
    const measureCode = producto.type_measure?.code || '';
    const measureName = producto.type_measure?.name || '';
    const categoryName = producto.category?.name || '';

    let statusText = 'Disponible';
    let statusType = 'success';
    if (quantityVal <= 0) {
        statusText = 'Sin stock';
        statusType = 'error';
    } else if (stockMinimo > 0 && quantityVal <= stockMinimo) {
        statusText = 'Stock bajo';
        statusType = 'warning';
    }

    const recetas = Array.isArray(producto.recetas_acopio) ? producto.recetas_acopio : [];
    const recetaDetalles = recetas.length > 0 && Array.isArray(recetas[0].recetas_acopio_detalle)
        ? recetas[0].recetas_acopio_detalle
        : [];
    const tieneReceta = recetaDetalles.length > 0;
    const recetaRows = recetaDetalles.map((d) => ({
        label: d.products_acopio?.name || 'Ingrediente',
        value: formatRecetaCantidad(d)
    }));

    const metrics = [
        {
            label: 'Stock',
            value: formatMeasureQuantity(quantityVal, measureCode),
            valueTone: quantityVal <= 0 ? 'error' : 'primary'
        },
        {
            label: 'Stock Mínimo',
            value: formatMeasureQuantity(stockMinimo, measureCode),
            valueTone: 'primary'
        },
        {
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
                        'RECETA DE MATERIA PRIMA',
                        recetaRows,
                        'Sin receta registrada'
                    )
                }
            } : {})
        }
    ];

    const infoFields = [
        {
            label: 'Categoría',
            value: categoryName || 'Sin categoría'
        },
        {
            label: 'Unidad de Medida',
            value: measureName || measureCode || 'No registrada'
        }
    ];

    const menuOptions = [
        onDelete && {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => onDelete(producto)
        }
    ].filter(Boolean);

    return (
        <PersonView
            isOpen={isOpen}
            onClose={onClose}
            width="420px"
            avatarIcon="cube"
            statusText={statusText}
            statusType={statusType}
            title={producto.name || 'Sin nombre'}
            subtitle={categoryName || undefined}
            metrics={metrics}
            infoSection={{
                title: 'INFORMACIÓN DE MATERIA PRIMA',
                columns: 2,
                fields: infoFields
            }}
            notesSection={{
                title: 'DESCRIPCIÓN',
                text: producto.description ? String(producto.description).trim() : '',
                emptyText: 'Sin descripción registrada.'
            }}
            primaryButtonLabel="Editar"
            primaryButtonIcon="edit"
            onPrimaryClick={() => {
                if (onEdit) onEdit(producto);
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
