import React from 'react';
import { BoxIcon } from 'boxicons-react';
import styles from './Leyenda.module.css';

const PRESET_COLORS = {
  default: '#64748b',
  info: 'var(--info-color, #468cfd)',
  success: 'var(--success-color, #10b981)',
  error: 'var(--error-color, #ef4444)',
  warning: 'var(--warning-color, #ed8936)',
  primary: 'var(--primary-color, #3182ce)',
  secondary: 'var(--secondary-color, #4a5568)',
};

const ALIGN_CLASSES = {
  start: styles.alignStart,
  center: styles.alignCenter,
  end: styles.alignEnd,
  between: styles.alignBetween,
};

const VARIANT_CLASSES = {
  plain: '',
  subtle: styles.subtle,
  bordered: styles.bordered,
};

const resolveColor = (color) => PRESET_COLORS[color] || color || PRESET_COLORS.default;

const renderMarker = (item, defaultType) => {
  const itemType = item.type || defaultType;
  const color = resolveColor(item.color);

  switch (itemType) {
    case 'square':
      return <span className={styles.square} style={{ backgroundColor: color }} />;
    case 'line':
      return <span className={styles.line} style={{ backgroundColor: color }} />;
    case 'icon':
      return (
        <BoxIcon
          name={item.icon || 'info-circle'}
          className={styles.icon}
          style={{ color, fill: color }}
        />
      );
    case 'text':
      return (
        <span className={styles.symbol} style={{ color }}>
          {item.symbol ?? '•'}
        </span>
      );
    case 'badge':
    case 'pill':
      return (
        <span
          className={styles.pill}
          style={{
            color,
            backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
          }}
        >
          {item.symbol ?? item.label}
        </span>
      );
    case 'dot':
    default:
      return <span className={styles.dot} style={{ backgroundColor: color }} />;
  }
};

/**
 * Componente reutilizable de leyenda para representar indicadores visuales
 * (puntos de color, cuadrados, líneas, íconos, texto o badges).
 */
const Leyenda = ({
  items = [],
  type = 'dot',
  title = null,
  direction = 'row',
  align = 'start',
  variant = 'plain',
  size = 'sm',
  className = '',
  style,
}) => {
  if (!items || items.length === 0) return null;

  const containerClasses = [
    styles.container,
    direction === 'column' ? styles.column : '',
    ALIGN_CLASSES[align] || styles.alignStart,
    VARIANT_CLASSES[variant] || '',
    size === 'md' ? styles.md : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses} style={style}>
      {title && <span className={styles.title}>{title}</span>}
      {items.map((item, idx) => {
        const itemType = item.type || type;
        const isSelfLabeledPill = (itemType === 'badge' || itemType === 'pill') && !item.symbol;

        return (
          <div key={item.key || item.label || idx} className={styles.item}>
            {renderMarker(item, type)}
            {!isSelfLabeledPill && item.label && (
              <span className={styles.label}>{item.label}</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default Leyenda;
