import React from 'react';
import { BoxIcon } from 'boxicons-react';
import styles from './Input.module.css';

const InputCall = ({ value, onClick, onClear, label, placeholder, required, readOnly, error, onClearError, ...rest }) => {
  const hasValue = value != null && value !== '';

  return (
    <div className={styles.root} {...rest}>
      {label && (
        <label className={styles.label}>
          {typeof label === 'string' ? label.toUpperCase() : label}
          {required && <span className={styles.required}> *</span>}
        </label>
      )}
      <div className={`${styles.inputWrap} ${readOnly ? styles.inputWrapReadOnly : ''}`}>
        <button
          type="button"
          onClick={
            readOnly
              ? undefined
              : () => {
                  onClearError?.();
                  onClick?.();
                }
          }
          className={`${styles.input} ${styles.callButton} ${hasValue && onClear && !readOnly ? styles.inputWithClear : ''} ${error ? styles.inputError : ''}`}
          disabled={readOnly}
          title={hasValue ? String(value) : undefined}
        >
          <span className={hasValue ? styles.value : styles.placeholder}>
            {hasValue ? value : placeholder}
          </span>
        </button>
        {hasValue && onClear && !readOnly && (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            tabIndex={-1}
            aria-label="Limpiar selección"
          >
            <BoxIcon name="x" className={styles.icon} />
          </button>
        )}
      </div>
      {error && (
        <div className={styles.errorTextMessage}>
          <BoxIcon name="error" className={styles.errorTextIcon} />
          <span>{typeof error === 'string' ? error : 'El campo es obligatorio'}</span>
        </div>
      )}
    </div>
  );
};

export default InputCall;
