import React from 'react';
import styles from './Doots.module.css';

const Doots = ({ size = 7, gap = 5, className = '', style }) => {
  const dotStyle = {
    width: `${size}px`,
    height: `${size}px`
  };

  return (
    <span
      className={`${styles.doots} ${className}`.trim()}
      style={{ gap: `${gap}px`, ...style }}
      role="status"
      aria-label="Cargando"
    >
      <span className={styles.dot} style={dotStyle} />
      <span className={styles.dot} style={dotStyle} />
      <span className={styles.dot} style={dotStyle} />
    </span>
  );
};

export default Doots;
