import React, { useEffect, useState } from 'react';
import ReceiptView from '../../../../components/views/ReceiptView';
import useFechaLiteral from '../../../../hooks/useFechaLiteral';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';
import MarcarPago from './MarcarPago';
import AnularPago from './AnularPago';
import EliminarPago from './EliminarPago';
import RegistrosPago from './RegistrosPago';
import { useToast } from '../../../../context/ToastContext';
import pagosDamabravaService from '../../../../services/pagosDamabravaService';
import reglasProduccionDamabravaService from '../../../../services/reglasProduccionDamabravaService';
import { seleccionarReglaParaProducto, calcularPagoProcesos } from '../../../../utils/reglasPagoHelper';

const formatNumber = (value, decimals = 2) => {
    const num = Number(value || 0);
    return num.toLocaleString('es-BO', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
};

const ViewInfoPago = ({
    isOpen,
    onClose,
    pago,
    onPagoActualizado,
    onPagoEliminado,
    showActions = false
}) => {
    const [detallePago, setDetallePago] = useState(pago || null);
    const [isMarcarOpen, setIsMarcarOpen] = useState(false);
    const [isAnularOpen, setIsAnularOpen] = useState(false);
    const [isEliminarOpen, setIsEliminarOpen] = useState(false);
    const [isRegistrosOpen, setIsRegistrosOpen] = useState(false);

    const [loadingRegistros, setLoadingRegistros] = useState(false);
    const [registrosFetched, setRegistrosFetched] = useState([]);
    const [reglasFetched, setReglasFetched] = useState([]);
    const { showDanger } = useToast();

    // Mismo hook que usa el resto de la app para fechas con hora
    // (movimientos, pedidos, etc.) en vez del formateador aparte de dateUtils.
    const fechaInicioLiteral = useFechaLiteral(detallePago?.fecha_inicio, false, true);
    const fechaFinLiteral = useFechaLiteral(detallePago?.fecha_fin, false, true);
    const fechaCreacion = useFechaLiteral(detallePago?.fecha, false, false);

    useEffect(() => {
        if (isOpen) {
            setDetallePago(pago || null);
        }
    }, [isOpen, pago]);

    if (!detallePago && !isOpen) return null;

    const estadoActual = detallePago?.estado || 'pendiente';
    const responsableNombre = detallePago?.responsable?.name || 'Sin responsable';
    const periodoTexto = detallePago
        ? `${fechaInicioLiteral} - ${fechaFinLiteral}`
        : '--';
    
    const registradoPorNombre =
        detallePago?.registrado_por?.name ||
        detallePago?.personal?.name ||
        detallePago?.user?.name ||
        'Sin información';
    

    const extrasNumber = Number(detallePago?.extras) || 0;
    const aumentoNumber = Number(detallePago?.aumento) || 0;
    const descuentoNumber = Number(detallePago?.descuento) || 0;
    const totalProduccion = Number(detallePago?.total) || 0;
    const totalConAjustes = Number(detallePago?.total_ajustado) || Number(detallePago?.total_con_ajustes) || (totalProduccion + extrasNumber + aumentoNumber - descuentoNumber);

    const financeItems = [
        { clave: 'Total Producción', valor: `Bs. ${formatNumber(totalProduccion)}` }
    ];
    if (extrasNumber > 0) financeItems.push({ clave: 'Extras (Bs.)', valor: `+ Bs. ${formatNumber(extrasNumber)}`, colorValor: 'var(--success-color)' });
    if (aumentoNumber > 0) financeItems.push({ clave: 'Aumento (Bs.)', valor: `+ Bs. ${formatNumber(aumentoNumber)}`, colorValor: 'var(--success-color)' });
    if (descuentoNumber > 0) financeItems.push({ clave: 'Descuento (Bs.)', valor: `- Bs. ${formatNumber(descuentoNumber)}`, colorValor: 'var(--error-color)' });

    const handlePagoActualizado = (pagoActualizado) => {
        setDetallePago(pagoActualizado);
        if (onPagoActualizado) onPagoActualizado(pagoActualizado);
    };

    const handlePagoEliminado = (id) => {
        setIsEliminarOpen(false);
        onClose();
        if (onPagoEliminado) onPagoEliminado(id);
    };

    const handleVerRegistros = async () => {
        if (!detallePago?.id) return;
        setLoadingRegistros(true);
        try {
            const [reglasRes, registrosRes] = await Promise.all([
                reglasProduccionDamabravaService.getAll(),
                pagosDamabravaService.getRegistros(detallePago.id)
            ]);

            if (!reglasRes.success) {
                showDanger('Error', 'No se pudieron cargar las reglas de producción.');
                return;
            }

            if (!registrosRes.success) {
                showDanger('Error', 'No se pudieron cargar los registros del pago.');
                return;
            }

            const registrosData = Array.isArray(registrosRes.data) ? registrosRes.data : [];
            const reglasData = reglasRes.data || [];

            const calculados = registrosData.map((registro) => {
                const productoDetalle = registro.producto_almacen || null;
                const regla = seleccionarReglaParaProducto(reglasData, registro, productoDetalle);
                const usarCantidadVerificada = ['verificado', 'Ingresado'].includes(registro?.estado);
                const cantidadBase = usarCantidadVerificada
                    ? Number(registro?.cantidad_verificada) || 0
                    : Number(registro?.terminados) || 0;

                const resultado = calcularPagoProcesos({
                    regla,
                    terminados: cantidadBase,
                    productoDetalle,
                    proceso: registro?.proceso
                });

                return {
                    id: registro.id,
                    fecha: registro?.fecha || registro?.created_at,
                    producto: productoDetalle?.name || 'Sin producto',
                    terminados: Number(registro?.terminados) || 0,
                    verificados: Number(registro?.cantidad_verificada) || 0,
                    cantidadLabel: usarCantidadVerificada ? 'Verificados' : 'Terminados',
                    cantidadValor: cantidadBase,
                    ...resultado
                };
            });

            setRegistrosFetched(calculados);
            setIsRegistrosOpen(true);
        } catch (error) {
            console.error('Error fetching data:', error);
            showDanger('Error', 'Hubo un error de conexión al cargar registros.');
        } finally {
            setLoadingRegistros(false);
        }
    };

    const isPagado = estadoActual === 'pagado';
    const detailsContent = (
        <>
            {periodoTexto && (
                <ColumnInfo
                    title="Periodo"
                    noScroll={true}
                    items={[
                        { icon: 'calendar', text: periodoTexto }
                    ]}
                />
            )}
            <ColumnInfo
                title="Detalles"
                noScroll={true}
                items={[
                    { clave: 'Cernido', valor: `Bs. ${formatNumber(detallePago?.cernido, 2)}` },
                    { clave: 'Sellado', valor: `Bs. ${formatNumber(detallePago?.sellado, 2)}` },
                    { clave: 'Envasado', valor: `Bs. ${formatNumber(detallePago?.envasado, 2)}` },
                    { clave: 'Etiquetado', valor: `Bs. ${formatNumber(detallePago?.etiquetado, 2)}` }
                ]}
            />
            <ColumnInfo
                title="Finanzas"
                noScroll={true}
                items={financeItems}
                finance={true}
                financeTotal={`Bs. ${formatNumber(totalConAjustes)}`}
            />
        </>
    );

    const menuOptions = [
        !isPagado
            ? {
                label: 'Marcar pagado',
                icon: 'check-circle',
                onClick: () => setIsMarcarOpen(true)
            }
            : {
                label: 'Anular',
                icon: 'undo',
                onClick: () => setIsAnularOpen(true)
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
            isOpen={Boolean(detallePago) && isOpen && !isMarcarOpen && !isAnularOpen && !isEliminarOpen && !isRegistrosOpen}
            onClose={onClose}
            width="420px"
            receipt={true}
            statusText={isPagado ? 'Pagado' : 'Pendiente'}
            statusType={isPagado ? 'success' : 'error'}
            icon={isPagado ? 'check' : 'time-five'}
            title="Pago Registrado"
            subtitle={fechaCreacion}
            totalLabel={isPagado ? 'TOTAL PAGADO' : 'TOTAL A PAGAR'}
            totalValue={`Bs. ${formatNumber(totalConAjustes)}`}
            badgeLabel={responsableNombre}
            badgeIcon="user"
            receiptIdLabel="Registrado por"
            receiptId={registradoPorNombre}
            copyable={false}
            detailsTitle="Ver detalles y finanzas"
            detailsIcon="info-circle"
            detailsModalTitle="Detalles y finanzas"
            detailsContent={detailsContent}
            mobileDetailsContent={detailsContent}
            primaryButtonLabel="VER REGISTROS"
            primaryButtonIcon="list-ul"
            primaryButtonLoading={loadingRegistros}
            primaryButtonDisabled={loadingRegistros}
            onPrimaryClick={handleVerRegistros}
            downloadIcon={null}
            menuIcon="dots-vertical-rounded"
            menuOptions={menuOptions}
            menuPosition="top"
            menuAlign="end"
            showActions={showActions}
            alwaysShowPrimaryButton={true}
        />

        <MarcarPago
            isOpen={isMarcarOpen}
            onClose={() => setIsMarcarOpen(false)}
            pago={detallePago}
            onMarcar={handlePagoActualizado}
        />

        <AnularPago
            isOpen={isAnularOpen}
            onClose={() => setIsAnularOpen(false)}
            pago={detallePago}
            onAnular={handlePagoActualizado}
        />

        <EliminarPago
            isOpen={isEliminarOpen}
            onClose={() => setIsEliminarOpen(false)}
            pago={detallePago}
            onEliminar={handlePagoEliminado}
        />

        <RegistrosPago
            isOpen={isRegistrosOpen}
            onClose={() => setIsRegistrosOpen(false)}
            data={registrosFetched}
        />
        </>
    );
};

export default ViewInfoPago;
