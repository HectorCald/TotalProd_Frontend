import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import Skeleton from '../common/widgets/Skeleton';
import styles from './GraficoCategorias.module.css';

const GraficoCategorias = ({ data = [], total = 0, cargando = false, noDisponible = false }) => {
  const formatInteger = (val) => {
    const num = parseInt(val ?? 0);
    if (isNaN(num)) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const colores = [
    '#ef4444', // Rojo
    '#3b82f6', // Azul
    '#10b981', // Verde
    '#f59e0b', // Naranja/Ámbar
    '#ec4899', // Rosado
    '#8b5cf6', // Púrpura
    '#06b6d4', // Cyan
    '#eab308', // Amarillo
    '#14b8a6', // Teal
    '#64748b'  // Gris Slate
  ];

  const chartData = React.useMemo(() => {
    if (!data || data.length === 0) {
      return [{ nombre: 'Sin datos', valor: 1, visual_valor: 1 }];
    }
    const sumValues = data.reduce((acc, curr) => acc + curr.valor, 0);
    const minThreshold = sumValues * 0.025; // 2.5% minimum visual width
    return data.map(item => {
      const visualValue = item.valor > 0 && item.valor < minThreshold ? minThreshold : item.valor;
      return {
        ...item,
        visual_valor: visualValue
      };
    });
  }, [data]);

  const mesActual = React.useMemo(() => {
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return meses[new Date().getMonth()];
  }, []);

  const totalAMostrar = noDisponible ? (total || 0) : total;

  return (
    <div className={styles.contenedorTarjeta}>
      {noDisponible && (
        <div className={styles.overlayBloqueo}>
          <span className={styles.badgeNoDisponible}>No disponible por el momento</span>
        </div>
      )}
      {cargando ? (
        <div className={styles.contenedorCabeceraYGrafico}>
          <div className={styles.cabecera}>
            <div className={styles.tituloGrupo}>
              <Skeleton width="34px" height="34px" borderRadius="10px" />
              <Skeleton width="140px" height="18px" />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '240px', gap: '20px' }}>
            <Skeleton width="160px" height="160px" borderRadius="50%" />
            <Skeleton width="120px" height="18px" />
          </div>
        </div>
      ) : (
        <>
          <div className={styles.contenedorCabeceraYGrafico}>
            <div className={styles.cabecera}>
              <div className={styles.tituloGrupo}>
                <span className={styles.iconoCaja}>
                  <i className="bx bx-pie-chart-alt-2" />
                </span>
                <h3 className={styles.titulo}>{`Categorías · ${mesActual}`}</h3>
              </div>
            </div>
            <div className={styles.contenedorSeccionGrafica}>
              <div className={styles.contenedorGraficoRelativo}>
                <ResponsiveContainer width="100%" height={200} debounce={150}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="visual_valor"
                      nameKey="nombre"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={2}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={(!data || data.length === 0) ? '#e4e4e7' : colores[index % colores.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.96)',
                        border: '1px solid rgba(0, 0, 0, 0.06)',
                        borderRadius: '12px',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
                        fontSize: '13px',
                        padding: '8px 12px'
                      }}
                      formatter={(value, name, props) => [
                        (!data || data.length === 0) ? 0 : formatInteger(props.payload.valor),
                        name
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.centroTexto}>
                  <span className={styles.valorCentro}>{formatInteger(totalAMostrar)}</span>
                  <span className={styles.labelCentro} style={{ textAlign: 'center', lineHeight: '1.2' }}>Productos<br/>vendidos</span>
                </div>
              </div>

              <div className={styles.subtituloCategorias}>{data.length < 6 ? 'Categorías más vendidas' : '6 categorías más vendidas'}</div>
            </div>
          </div>

          <div className={styles.leyenda}>
            {data.map((item, index) => (
              <div key={index} className={styles.itemLeyenda}>
                <span className={styles.punto} style={{ backgroundColor: colores[index % colores.length] }} />
                <span className={styles.textoItem}>{item.nombre}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default React.memo(GraficoCategorias);
