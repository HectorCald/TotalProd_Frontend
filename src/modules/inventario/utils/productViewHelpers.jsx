import React from 'react';

export const formatRecetaCantidad = (detalle) => {
    const tm = detalle?.products_acopio?.type_measure || {};
    const codeMayor = tm.code || '';
    const codeMenor = tm.code_menor || '';
    const measureValue = tm.value ? Number(tm.value) : null;
    const cantidadNum = Number(detalle?.cantidad);

    if (isNaN(cantidadNum) || cantidadNum <= 0) {
        return `0 ${codeMayor}`.trim();
    }
    if (measureValue && cantidadNum < 1) {
        const menor = Math.round(cantidadNum * measureValue);
        return `${menor} ${codeMenor}`.trim();
    }
    const rounded = Math.round(cantidadNum * 1000) / 1000;
    const formatted = Number.isInteger(rounded)
        ? `${rounded}`
        : `${rounded}`.replace(/\.0+$/, '').replace(/(\.[\d]*?)0+$/, '$1');
    return `${formatted} ${codeMayor}`.trim();
};

export const renderDropdownListCard = (title, rows, emptyText) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '2px' }}>
        <span style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            color: '#94a3b8',
            padding: '2px 4px'
        }}>
            {title}
        </span>

        {rows.length === 0 ? (
            <div style={{
                padding: '10px 6px',
                fontSize: '12px',
                color: '#94a3b8',
                textAlign: 'center'
            }}>
                {emptyText}
            </div>
        ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {rows.map((row, idx) => (
                    <div
                        key={idx}
                        style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #eef2f6',
                            borderRadius: '8px',
                            padding: '8px 10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px'
                        }}
                    >
                        <span style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#0f172a',
                            lineHeight: 1.3,
                            wordBreak: 'break-word'
                        }}>
                            {row.label}
                        </span>
                        <span style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: 'var(--primary-color, #2dbea1)',
                            whiteSpace: 'nowrap',
                            fontVariantNumeric: 'tabular-nums'
                        }}>
                            {row.value}
                        </span>
                    </div>
                ))}
            </div>
        )}
    </div>
);
