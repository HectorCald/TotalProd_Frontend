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
                    { clave: 'Asistente', valor: 'Carlos · Solo lectura', icon: 'bot' },
                    { clave: 'Historial', valor: 'Máximo 10 consultas', icon: 'history' },
                    { clave: 'Límite diario', valor: 'Compartido por empresa', icon: 'bar-chart-alt-2' },
                    { clave: 'Alcance', valor: `Desde ${fechaInicioMemoria} (30 días)`, icon: 'calendar' }
                ]}
            />

            <ColumnInfo
                variant="changes"
                title="Reglas y recomendaciones de uso"
                items={[
                    'Si la barra de uso llega al 100%, no se podrán realizar más consultas hasta el día siguiente.',
                    'Al realizar nuevas preguntas se eliminan automáticamente las más antiguas.',
                    'Cada consulta es independiente; para dar seguimiento, presiona "Contexto" en una respuesta y se adjuntará junto a su pregunta.',
                    'Especifica el módulo, filtros exactos (nombre, estado o fecha anterior a 30 días) y si deseas ver el detalle de productos o abonos.',
                    'Carlos únicamente consulta datos y explica el funcionamiento de módulos habilitados; no crea, edita, anula ni elimina registros.'
                ]}
            />
        </ModalCentro>
    );
};

export default ModalGuiaChatbot;
