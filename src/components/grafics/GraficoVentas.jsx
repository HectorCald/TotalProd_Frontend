import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import useFormatNumber from '../../hooks/useFormatNumber';
import Skeleton from '../common/widgets/Skeleton';
import styles from './GraficoVentas.module.css';

const GraficoVentas = ({ data = [], cargando = false, noDisponible = false }) => {
  const { formatPrice } = useFormatNumber();

  const anoActual = React.useMemo(() => {
    return new Date().getFullYear();
  }, []);

  const chartData = React.useMemo(() => {
    if (data && data.length > 0) return data;
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return meses.map(m => ({ fecha: m, Ventas: 0, Pedidos: 0, Gastos: 0 }));
  }, [data]);

  const hasPedidos = React.useMemo(() => {
    return chartData.some(item => item.Pedidos !== undefined);
  }, [chartData]);

  const hasGastos = React.useMemo(() => {
    return chartData.some(item => item.Gastos !== undefined);
  }, [chartData]);

  return (
    <div className={styles.contenedorGrafico}>
      {noDisponible && (
        <div className={styles.overlayBloqueo}>
          <span className={styles.badgeNoDisponible}>No disponible por el momento</span>
        </div>
      )}
      <div className={styles.cabecera}>
        {cargando ? (
          <>
            <div className={styles.tituloGrupo}>
              <Skeleton width="34px" height="34px" borderRadius="10px" />
              <Skeleton width="130px" height="18px" />
            </div>
            <Skeleton width="105px" height="14px" />
          </>
        ) : (
          <>
            <div className={styles.tituloGrupo}>
              <span className={styles.iconoCaja}>
                <i className="bx bx-bar-chart-alt-2" />
              </span>
              <h3 className={styles.titulo}>{`Ventas · ${anoActual}`}</h3>
            </div>
            <span className={styles.subtitulo}>Resumen mensual</span>
          </>
        )}
      </div>
      <div className={styles.cuerpoGrafico}>
        {cargando ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px' }}>
            <Skeleton width="100%" height="300px" borderRadius="12px" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300} debounce={150}>
            <BarChart data={chartData} barGap={4} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
              <XAxis 
                dataKey="fecha" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#a1a1aa', fontSize: 12 }} 
              />
              <YAxis 
                yAxisId="left"
                domain={[0, 'auto']}
                allowDecimals={false}
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#a1a1aa', fontSize: 12 }} 
                tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
              />
              {hasPedidos && (
                <YAxis 
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 'auto']}
                  allowDecimals={false}
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#a1a1aa', fontSize: 12 }} 
                />
              )}
              <Tooltip 
                cursor={{ fill: 'rgba(244, 244, 245, 0.7)' }}
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.96)',
                  border: '1px solid rgba(0, 0, 0, 0.06)',
                  borderRadius: '12px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
                  fontSize: '13px',
                  padding: '10px 14px'
                }}
                formatter={(value, name) => [name === 'Pedidos' ? value : `Bs. ${formatPrice(value)}`, name]} 
                labelFormatter={(label) => {
                  const mapMeses = {
                    'Ene': 'Enero', 'Feb': 'Febrero', 'Mar': 'Marzo', 'Abr': 'Abril',
                    'May': 'Mayo', 'Jun': 'Junio', 'Jul': 'Julio', 'Ago': 'Agosto',
                    'Sep': 'Septiembre', 'Oct': 'Octubre', 'Nov': 'Noviembre', 'Dic': 'Diciembre'
                  };
                  return mapMeses[label] || label;
                }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12.5px', color: '#52525b' }} />
              <Bar 
                yAxisId="left"
                dataKey="Ventas" 
                fill="#6366f1" 
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
              {hasGastos && (
                <Bar 
                  yAxisId="left"
                  dataKey="Gastos" 
                  fill="#ef4444" 
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              )}
              {hasPedidos && (
                <Bar 
                  yAxisId="right"
                  dataKey="Pedidos" 
                  fill="#f97316" 
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default React.memo(GraficoVentas);
