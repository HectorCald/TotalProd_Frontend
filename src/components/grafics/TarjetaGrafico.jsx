import React from 'react';
import styles from './TarjetaGrafico.module.css';
import Skeleton from '../common/widgets/Skeleton';
import useFormatNumber from '../../hooks/useFormatNumber';

const hexToRgba = (color, alpha) => {
  if (!color || !color.startsWith('#')) return `rgba(113, 113, 122, ${alpha})`;
  let hex = color.slice(1);
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  const int = parseInt(hex, 16);
  if (isNaN(int)) return `rgba(113, 113, 122, ${alpha})`;
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const TarjetaGrafico = ({
  titulo,
  valor = 0,
  valorAnterior = null,
  labelAnterior = null,
  subtitulo = null,
  icon = null,
  cargando,
  color,
  noDisponible = false,
  esMoneda = true
}) => {
  const { formatPrice } = useFormatNumber();

  if (cargando) {
    return (
      <div className={styles.contenedorTarjeta}>
        <div className={styles.cabecera}>
          <div className={styles.tituloGrupo}>
            {icon && <Skeleton width="34px" height="34px" borderRadius="10px" />}
            <Skeleton width="110px" height="16px" />
          </div>
          <Skeleton width="58px" height="22px" borderRadius="999px" />
        </div>
        <Skeleton width="150px" height="30px" />
        <div className={styles.pieTarjeta}>
          <Skeleton width="70px" height="14px" />
          <Skeleton width="95px" height="14px" />
        </div>
      </div>
    );
  }

  const formatInteger = (val) => {
    const num = parseInt(val ?? 0, 10);
    if (isNaN(num)) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const formatValor = (val) => {
    if (typeof val !== 'number') return val;
    return esMoneda ? `Bs. ${formatPrice(val)}` : formatInteger(val);
  };

  const valorAMostrar = noDisponible ? (typeof valor === 'number' && valor === 0 ? 0 : valor) : valor;
  const valorFormateado = formatValor(valorAMostrar);

  const tieneAnterior = typeof valor === 'number' && typeof valorAnterior === 'number';
  let porcentaje = null;
  if (tieneAnterior) {
    if (valorAnterior === 0) {
      porcentaje = valor > 0 ? 100 : 0;
    } else {
      porcentaje = ((valor - valorAnterior) / valorAnterior) * 100;
    }
  }

  const esNeutro = porcentaje === null || Math.abs(porcentaje) < 0.05;
  const esPositivo = porcentaje !== null && porcentaje >= 0.05;
  const porcentajeTexto = porcentaje === null
    ? null
    : esNeutro
      ? '0%'
      : `${esPositivo ? '+' : '-'}${Math.abs(porcentaje).toFixed(1).replace('.', ',').replace(',0', '')}%`;

  const clasePorcentaje = esNeutro
    ? styles.neutro
    : (esPositivo ? styles.positivo : styles.negativo);

  const iconoPorcentaje = esNeutro
    ? 'bx-minus'
    : (esPositivo ? 'bx-up-arrow-alt' : 'bx-down-arrow-alt');

  return (
    <div className={styles.contenedorTarjeta}>
      {noDisponible && (
        <div className={styles.overlayBloqueo}>
          <span className={styles.badgeNoDisponible}>No disponible por el momento</span>
        </div>
      )}
      <div className={styles.cabecera}>
        <div className={styles.tituloGrupo}>
          {icon && (
            <span
              className={styles.iconoCaja}
              style={{
                backgroundColor: hexToRgba(color, 0.12),
                color: color || '#18181b'
              }}
            >
              <i className={`bx bx-${icon}`} />
            </span>
          )}
          <h3 className={styles.titulo}>{titulo}</h3>
        </div>
        {porcentajeTexto && (
          <span className={`${styles.indicadorPorcentaje} ${clasePorcentaje}`}>
            <i className={`bx ${iconoPorcentaje}`} />
            {porcentajeTexto}
          </span>
        )}
      </div>

      <div className={styles.filaValor}>
        <span className={styles.valor}>{valorFormateado}</span>
      </div>

      {(subtitulo || tieneAnterior) && (
        <div className={styles.pieTarjeta}>
          <span className={styles.textoComparacion}>{subtitulo || ''}</span>
          {tieneAnterior && (
            <span className={styles.valorAnterior}>
              {labelAnterior ? `${labelAnterior}: ` : 'Ant.: '}
              {formatValor(valorAnterior)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(TarjetaGrafico);
