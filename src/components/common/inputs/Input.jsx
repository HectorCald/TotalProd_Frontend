import React, { useState, useRef, useLayoutEffect } from 'react';
import { BoxIcon } from 'boxicons-react';
import styles from './Input.module.css';

// Formatea un valor numérico para mostrar: separador de miles "." y decimales ","
const formatDisplayValue = (raw) => {
  if (raw === '' || raw === null || raw === undefined) return '';
  const str = String(raw);
  const trailingComma = str.endsWith(',') || str.endsWith('.');
  const parts = str.replace(',', '.').split('.');
  const intPart = parts[0];
  const decPart = parts.length > 1 ? parts[1] : null;
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (trailingComma) return `${intFormatted},`;
  if (decPart !== null) return `${intFormatted},${decPart}`;
  return intFormatted;
};

const Input = ({
  type,
  tipo,
  value,
  onChange,
  label,
  placeholder,
  required,
  error,
  errorType = 'error',
  onClearError,
  readOnly,
  isSearch = false,   // ← nuevo: muestra X para limpiar cuando hay valor
  suffix,             // ← nuevo: texto fijo a la derecha (ej: .pdf)
  onSuffixClick,      // ← opcional: convierte el sufijo en botón interactivo
  inputRef: externalRef,
  ...rest
}) => {
  const t = tipo ?? type ?? 'text';
  const isNumber = t === 'number';
  const isPassword = t === 'password';
  const isTextarea = t === 'textarea';
  const isTel = t === 'tel';
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [suffixWidth, setSuffixWidth] = useState(0);
  const internalRef = useRef(null);
  const suffixRef = useRef(null);
  const ref = externalRef || internalRef;

  const hasSuffix = !isTextarea && suffix !== undefined && suffix !== null && suffix !== '';

  useLayoutEffect(() => {
    if (hasSuffix && suffixRef.current) {
      setSuffixWidth(suffixRef.current.offsetWidth + (onSuffixClick ? 8 : 16));
    } else {
      setSuffixWidth(0);
    }
  }, [hasSuffix, suffix, onSuffixClick]);

  const handleInputChange = (e) => {
    if (isNumber) {
      const raw = e.target.value;
      const stripped = raw.replace(/\./g, '').replace(',', '.');
      if (stripped !== '' && !/^-?\d*\.?\d*$/.test(stripped)) return;
      onChange?.({ ...e, target: { ...e.target, value: stripped } });
      onClearError?.();
      return;
    }
    if (isTel) {
      const raw = e.target.value;
      const stripped = raw.replace(/[^0-9+]/g, '');
      onChange?.({ ...e, target: { ...e.target, value: stripped } });
      onClearError?.();
      return;
    }
    onChange?.(e);
    onClearError?.();
  };

  const handleClearSearch = () => {
    onChange?.({ target: { value: '' } });
    // Dar foco al input tras limpiar
    setTimeout(() => ref.current?.focus(), 0);
  };

  const displayValue = isNumber ? formatDisplayValue(value ?? '') : (value ?? '');
  const inputType = isNumber ? 'text' : (isPassword && showPassword ? 'text' : t);
  const showPasswordToggle = isPassword && !readOnly;
  const showClearBtn = isSearch && !isPassword && String(value ?? '').length > 0 && !readOnly;
  const hasRightIcon = showPasswordToggle || showClearBtn;

  const errorClass = error ? (errorType === 'warning' ? styles.inputWarning : errorType === 'info' ? styles.inputInfo : errorType === 'success' ? styles.inputSuccess : styles.inputError) : '';

  return (
    <div className={styles.root}>
      {label && (
        <label className={styles.label}>
          {typeof label === 'string' ? label.toUpperCase() : label}
          {required && <span className={styles.required}> *</span>}
        </label>
      )}
      <div className={`${styles.inputWrap} ${readOnly ? styles.inputWrapReadOnly : ''} ${hasRightIcon ? styles.inputWrapWithIcon : ''}`}>
        {isTextarea ? (
          <textarea
            ref={ref}
            value={value ?? ''}
            onChange={readOnly ? undefined : handleInputChange}
            placeholder={placeholder}
            className={`${styles.input} ${errorClass}`}
            required={required}
            readOnly={readOnly}
            tabIndex={readOnly ? -1 : undefined}
            rows={3}
            style={{ resize: 'none', height: '120px' }}
            {...rest}
          />
        ) : (
          <input
            ref={ref}
            type={inputType}
            inputMode={isNumber ? 'decimal' : (isTel ? 'tel' : undefined)}
            value={displayValue}
            onChange={readOnly ? undefined : handleInputChange}
            placeholder={placeholder}
            className={`${styles.input} ${errorClass}`}
            style={hasSuffix && suffixWidth ? { paddingRight: suffixWidth } : undefined}
            onWheel={isNumber ? (e) => e.target.blur() : undefined}
            onFocus={readOnly ? (e) => e.target.blur() : () => setIsFocused(true)}
            onBlur={isNumber ? () => setIsFocused(false) : undefined}
            required={required}
            readOnly={readOnly}
            tabIndex={readOnly ? -1 : undefined}
            {...rest}
          />
        )}

        {hasSuffix && (
          onSuffixClick ? (
            <button
              type="button"
              ref={suffixRef}
              className={`${styles.inputSuffix} ${styles.inputSuffixButton}`}
              onClick={readOnly ? undefined : onSuffixClick}
              disabled={readOnly}
              tabIndex={-1}
              title="Cambiar unidad"
            >
              {suffix}
            </button>
          ) : (
            <span ref={suffixRef} className={styles.inputSuffix}>
              {suffix}
            </span>
          )
        )}

        {/* Botón X: buscar con valor */}
        {showClearBtn && (
          <button
            type="button"
            className={styles.togglePassword}
            onClick={handleClearSearch}
            tabIndex={-1}
            aria-label="Limpiar búsqueda"
          >
            <BoxIcon name="x" className={styles.icon} />
          </button>
        )}

        {/* Toggle password */}
        {showPasswordToggle && (
          <button
            type="button"
            className={styles.togglePassword}
            onClick={() => setShowPassword((v) => !v)}
            tabIndex={-1}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            <BoxIcon name={showPassword ? 'hide' : 'show'} className={styles.icon} />
          </button>
        )}
      </div>
      {error && (
        <div className={errorType === 'warning' ? styles.warningTextMessage : errorType === 'info' ? styles.infoTextMessage : errorType === 'success' ? styles.successTextMessage : styles.errorTextMessage}>
          <BoxIcon name={errorType === 'warning' ? 'error-circle' : errorType === 'info' ? 'info-circle' : errorType === 'success' ? 'check-circle' : 'error'} className={styles.errorTextIcon} />
          <span>{typeof error === 'string' ? error : 'El campo es obligatorio'}</span>
        </div>
      )}
    </div>
  );
};

export default Input;
