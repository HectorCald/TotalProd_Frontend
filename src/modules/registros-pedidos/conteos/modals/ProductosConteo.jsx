import React, { useMemo, useState, useEffect } from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import Tabla from '../../../../components/common/information/Tabla';
import conteosService from '../../../../services/conteosService';
import { useToast } from '../../../../context/ToastContext';
import LoadingSpinner from '../../../../components/common/widgets/LoadingSpinner';
import Leyenda from '../../../../components/common/widgets/Leyenda';
import useVirtualPagination from '../../../../hooks/useVirtualPagination';
import { useLayout } from '../../../../context/LayoutContext';

const getDiffInfo = (row, isAlmacen) => {
    const diff = Number((Number(row.fisico || 0) - Number(row.sistema || 0)).toFixed(4));
    if (diff === 0) return { diff, tipo: 'gris', color: 'gray' };
    if (diff > 0) return { diff, tipo: 'verde', color: '#10b981' };
    if (!isAlmacen && Math.abs(diff) <= 1) {
        return { diff, tipo: 'naranja', color: 'var(--warning-color, #f97316)' };
    }
    return { diff, tipo: 'rojo', color: '#ef4444' };
};

const ProductosConteo = ({ isOpen, onClose, conteoSeleccionado }) => {
    const { isLargeScreen } = useLayout();
    const [detalles, setDetalles] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const { showDanger } = useToast();

    useEffect(() => {
        if (isOpen && conteoSeleccionado?.id) {
            const cargarDetalles = async () => {
                setIsLoading(true);
                try {
                    const resp = await conteosService.getDetalles(conteoSeleccionado.id);
                    if (resp.success) {
                        setDetalles(resp.data || []);
                    } else {
                        showDanger('Error', resp.message || 'Error al cargar detalles');
                    }
                } catch (error) {
                    showDanger('Error', 'Error al cargar detalles del conteo');
                } finally {
                    setIsLoading(false);
                }
            };
            cargarDetalles();
        } else {
            setDetalles([]);
            setSearch('');
            setTableFilters({});
        }
    }, [isOpen, conteoSeleccionado, showDanger]);

    const isAlmacen = conteoSeleccionado?.tipo === 'almacen';

    const columns = useMemo(() => {
        const formatCantidad = (value, row) => {
            const num = Number(value || 0);
            if (isAlmacen) return `${num} ud`;
            const medidaCode = row.producto_acopio?.type_measure?.code || '';
            return `${num.toFixed(2)} ${medidaCode}`.trim();
        };

        return [
        {
            header: 'Producto',
            render: (row) => isAlmacen ? (row.producto_almacen?.name || 'Sin nombre') : (row.producto_acopio?.name || 'Sin nombre'),
            width: isAlmacen ? '40%' : '30%',
            isMobileMain: true
        },
        {
            header: 'Sistema',
            render: (row) => formatCantidad(row.sistema, row),
            statusType: () => 'default',
            width: isAlmacen ? '20%' : '15%',
            isMobileStatus: true
        },
        {
            header: 'Físico',
            render: (row) => formatCantidad(row.fisico, row),
            statusType: () => 'info',
            width: isAlmacen ? '20%' : '15%',
            isMobileStatus2: true
        },
        {
            header: isAlmacen ? 'Diferencia' : 'DIF.',
            render: (row) => {
                const { diff, color } = getDiffInfo(row, isAlmacen);
                if (diff === 0) return <span style={{ color }}>0</span>;
                const diffFormatted = formatCantidad(Math.abs(diff), row);
                return <span style={{ color }}>{diff > 0 ? '+' : '-'}{diffFormatted}</span>;
            },
            width: isAlmacen ? '20%' : '15%',
            isMobileRight: true
        },
        ...(isAlmacen ? [] : [{
            header: 'Observaciones',
            render: (row) => row.justificacion || '--',
            width: '40%'
        }])
        ];
    }, [isAlmacen]);

    const [search, setSearch] = useState('');
    const [tableFilters, setTableFilters] = useState({});

    const productosFlattened = useMemo(() => {
        return (detalles || []).map(p => ({
            ...p,
            productoNombre: isAlmacen ? (p.producto_almacen?.name || '') : (p.producto_acopio?.name || '')
        }));
    }, [detalles, isAlmacen]);

    const filtersConfig = useMemo(() => [
        {
            id: 'sort_order',
            title: 'Ordenamiento',
            singleSelect: true,
            options: [
                { label: 'A - Z', value: 'asc' },
                { label: 'Z - A', value: 'desc' }
            ]
        },
        {
            id: 'diferencia',
            title: 'Diferencia',
            options: [
                { label: isAlmacen ? 'Rojo (Faltante)' : 'Rojo (Faltante > 1)', value: 'rojo', color: '#ef4444' },
                ...(!isAlmacen ? [{ label: 'Naranja (Faltante ≤ 1)', value: 'naranja', color: 'var(--warning-color, #f97316)' }] : []),
                { label: 'Verde (Sobrante)', value: 'verde', color: '#10b981' },
                { label: 'Gris (0 diferencia)', value: 'gris', color: 'gray' }
            ]
        }
    ], [isAlmacen]);

    const filteredDetalles = useMemo(() => {
        let result = [...productosFlattened];
        if (search) {
            const s = search.toLowerCase();
            result = result.filter(p => 
                p.productoNombre && p.productoNombre.toLowerCase().includes(s)
            );
        }

        const diffFilters = tableFilters.diferencia;
        if (diffFilters && diffFilters.length > 0) {
            result = result.filter(p => diffFilters.includes(getDiffInfo(p, isAlmacen).tipo));
        }
        
        result.sort((a, b) => {
            const valA = String(a.productoNombre || '');
            const valB = String(b.productoNombre || '');
            const direction = (tableFilters.sort_order && tableFilters.sort_order[0] === 'desc') ? -1 : 1;
            return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * direction;
        });
        
        return result;
    }, [productosFlattened, search, tableFilters, isAlmacen]);

    const { visibleItems, hasMore, loadMore } = useVirtualPagination(filteredDetalles, 30);

    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={onClose}
            title={`Productos del Conteo ${conteoSeleccionado?.codigo || ''}`}
            width="800px"
            hideFooter={true}
            contentStyle={{ paddingBlock: 0 }}
        >
            <div style={{ padding: '10px 0' }}>
                {isLoading ? (
                    <LoadingSpinner />
                ) : productosFlattened.length > 0 ? (
                    <Tabla
                        data={visibleItems}
                        columns={columns}
                        remote={true}
                        searchValue={search}
                        onSearchChange={setSearch}
                        externalFilters={tableFilters}
                        onFiltersChange={setTableFilters}
                        filters={filtersConfig}
                        searchKeys={['productoNombre']}
                        searchPlaceholder="Buscar por producto..."
                        subHeaderComponent={
                            !isLargeScreen ? (
                                <Leyenda
                                    items={[
                                        { label: 'Sistema registrado', color: 'default' },
                                        { label: 'Físico contado', color: 'info' }
                                    ]}
                                />
                            ) : null
                        }
                        containerStyle={{ minHeight: 'auto', padding: 0 }}
                        onLoadMore={hasMore ? loadMore : undefined}
                    />
                ) : (
                    <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
                        No hay productos para mostrar en este conteo.
                    </p>
                )}
            </div>
        </ModalCentro>
    );
};

export default ProductosConteo;
