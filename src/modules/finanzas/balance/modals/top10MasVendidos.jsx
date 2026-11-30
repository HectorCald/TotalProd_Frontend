import React from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import NoData from '../../../../components/common/widgets/NoData';

const Top10MasVendidos = ({
    isOpen,
    onClose,
    productos = [],
    items: customItems = null,
    title = 'Top 10 Productos Más Vendidos',
    mensaje = 'Productos con mayor cantidad de unidades vendidas en el periodo seleccionado.',
    emptyIcon = 'box',
    emptyDetail = 'No hay productos vendidos en este periodo'
}) => {
    const items = customItems || productos.slice(0, 10).map((prod, idx) => ({
        clave: `${idx + 1}. ${prod.name}`,
        valor: `${prod.cantidad} uds.`,
        colorValor: '#28a745'
    }));

    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            mensaje={mensaje}
            hideFooter={true}
            contentStyle={{ paddingTop: '4px', paddingBottom: '20px' }}
        >
            <div style={{ marginTop: '10px' }}>
                {items.length > 0 ? (
                    <ColumnInfo
                        noScroll={true}
                        items={items}
                    />
                ) : (
                    <NoData
                        icon={emptyIcon}
                        title="Sin ventas registradas"
                        detail={emptyDetail}
                        transparent={true}
                        minHeight="140px"
                    />
                )}
            </div>
        </ModalCentro>
    );
};

export default Top10MasVendidos;
