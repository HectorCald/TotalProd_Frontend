import React, { useState } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import EliminarConteo from './EliminarConteo';
import ReemplazarConteo from './ReemplazarConteo';
import ProductosConteo from './ProductosConteo';

const ViewInfo = ({ isOpen, onClose, conteo, onEliminar, onReemplazar, showActions = false }) => {
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isReemplazarOpen, setIsReemplazarOpen] = useState(false);
    const [isProductosOpen, setIsProductosOpen] = useState(false);

    const rawFechaStr = conteo?.fecha || '';
    const fechaLiteral = useFechaLiteral(rawFechaStr, false, true) || rawFechaStr;
    const subtitleFormatted = fechaLiteral ? fechaLiteral.replace(', ', ' • ') : '';

    if (!conteo) return null;

    const responsable = conteo.user?.name || conteo.personal?.name;
    const tipoLabel = conteo.tipo === 'almacen' ? 'Almacén' : 'Materia Prima';
    const statusType = conteo.tipo === 'almacen' ? 'info' : 'success';

    const handleConteoEliminado = (id) => {
        onClose();
        if (onEliminar) onEliminar(id);
    };

    const handleConteoReemplazado = (id) => {
        if (onReemplazar) onReemplazar(id);
    };

    const detailsContent = (
        <ColumnInfo
            title="Observaciones"
            noScroll={true}
            items={[
                ...(conteo.observaciones ? [{ text: conteo.observaciones }] : []),
                { text: 'Nota: Los productos registrados como contados son aquellos que tienen stock mayor a 0 contados o en el sistema.' }
            ]}
        />
    );

    const menuOptions = [
        {
            label: 'Reemplazar Stock',
            icon: 'refresh',
            onClick: () => setIsReemplazarOpen(true)
        },
        {
            label: 'Eliminar',
            icon: 'trash',
            onClick: () => setIsEliminarOpen(true)
        }
    ];

    return (
        <>
            <ReceiptView
                isOpen={isOpen && !isEliminarOpen && !isReemplazarOpen && !isProductosOpen}
                onClose={onClose}
                width="420px"
                statusText={tipoLabel}
                statusType={statusType}
                icon={conteo.tipo === 'almacen' ? 'box' : 'layer'}
                title={conteo.codigo || 'Conteo'}
                subtitle={subtitleFormatted}
                totalLabel="ÍTEMS CONTADOS"
                totalValue={conteo.detalles_count !== undefined ? `${conteo.detalles_count} ítems` : tipoLabel}
                badgeLabel={responsable || tipoLabel}
                badgeIcon={responsable ? 'user' : (conteo.tipo === 'almacen' ? 'box' : 'layer')}
                receiptIdLabel="Tipo de Conteo"
                receiptId={tipoLabel}
                copyable={false}
                detailsTitle="Ver observaciones"
                detailsIcon="info-circle"
                detailsModalTitle="Observaciones"
                detailsContent={detailsContent}
                mobileDetailsContent={detailsContent}
                primaryButtonLabel="VER ARTÍCULOS"
                primaryButtonIcon="shopping-bag"
                onPrimaryClick={() => setIsProductosOpen(true)}
                downloadIcon={null}
                menuIcon="dots-vertical-rounded"
                menuOptions={menuOptions}
                menuPosition="top"
                menuAlign="end"
                showActions={showActions}
                alwaysShowPrimaryButton={true}
            />

            <EliminarConteo
                isOpen={isEliminarOpen}
                onClose={() => setIsEliminarOpen(false)}
                conteoSeleccionado={conteo}
                onEliminar={handleConteoEliminado}
            />

            <ReemplazarConteo
                isOpen={isReemplazarOpen}
                onClose={() => setIsReemplazarOpen(false)}
                conteoSeleccionado={conteo}
                onReemplazar={handleConteoReemplazado}
            />

            <ProductosConteo
                isOpen={isProductosOpen}
                onClose={() => setIsProductosOpen(false)}
                conteoSeleccionado={conteo}
            />
        </>
    );
};

export default ViewInfo;
