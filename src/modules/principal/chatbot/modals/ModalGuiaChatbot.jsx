import React from 'react';
import ModalCentro from '../../../../components/common/modals/ModalCentro';
import ColumnInfo from '../../../../components/common/outputs/ColumnInfo';

const ModalGuiaChatbot = ({ isOpen, onClose, fechaInicioMemoria }) => {
    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={onClose}
            title="Cómo consultar a Carlos"
            hideCancel={true}
            confirmText="¡Entendido!"
            onConfirm={onClose}
            contentStyle={{ paddingBlock: 0 }}
        >
            <ColumnInfo
                noScroll={true}
                items={[
                    { clave: 'Asistente', valor: 'Carlos · Consultas de lectura', icon: 'bot' },
                    { clave: 'Contexto', valor: 'Cada pregunta es independiente', icon: 'revision' },
                    { clave: 'Alcance por defecto', valor: `Desde ${fechaInicioMemoria} (30 días)`, icon: 'calendar' }
                ]}
            />

            <ColumnInfo
                variant="changes"
                title="Pasos para una respuesta precisa al primer intento"
                items={[
                    'Nombra el módulo o dato que buscas: clientes, proveedores, personal, inventario de almacén o materia prima, movimientos, pedidos, conteos, cotizaciones, gastos, deudas o balance.',
                    'Haz una pregunta completa por mensaje: como no hay memoria entre preguntas, incluye en el mismo texto todos los datos necesarios sin hacer referencia a mensajes anteriores.',
                    'Agrega filtros puntuales cuando aplique: indica el nombre exacto del cliente, proveedor, empleado, producto, categoría o el estado (pendiente, pagada, vencida, finalizado, anulado).',
                    'Indica la fecha si es más antigua de 30 días: si buscas un día, mes o rango anterior al alcance por defecto, especifícalo en tu pregunta.',
                    'Solicita el detalle si lo necesitas: menciona expresamente si deseas ver los productos de una venta, pedido, cotización o conteo, o los pagos parciales de una deuda.'
                ]}
            />
        </ModalCentro>
    );
};

export default ModalGuiaChatbot;
