import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BoxIcon } from 'boxicons-react';
import ModalCentro from './ModalCentro';
import Boton from '../botones/Boton';
import { useLayout } from '../../../context/LayoutContext';
import { useModalStack } from '../../../context/ModalStackContext';
import styles from './ModalDesplegable.module.css';

/**
 * Modal controlado de opciones reutilizable.
 * En mobile muestra un bottom-sheet con el diseño de MenuDesplegable;
 * en PC muestra un ModalCentro con botones de clase input e iconos.
 */
const ModalDesplegable = ({
    isOpen,
    onClose,
    title,
    onBack,
    header,
    options = [],
    children,
    disableClose = false,
    closeOnSelect = false,
    showClose = false,
    zIndex
}) => {
    const { isLargeScreen } = useLayout();
    const { registerModal, unregisterModal } = useModalStack();
    const isMobile = !isLargeScreen;
    const modalIdRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const disableCloseRef = useRef(disableClose);
    const registerModalRef = useRef(registerModal);
    const unregisterModalRef = useRef(unregisterModal);
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
    registerModalRef.current = registerModal;
    unregisterModalRef.current = unregisterModal;

    const validOptions = (options || []).filter(Boolean);

    // Registrar en el stack de modales cuando abre en mobile para obedecer el back nativo
    useEffect(() => {
        if (isOpen && isMobile && !modalIdRef.current) {
            const modalId = `modal-desplegable-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            modalIdRef.current = modalId;
            registerModalRef.current(modalId, () => {
                if (!disableCloseRef.current && onCloseRef.current) {
                    onCloseRef.current();
                }
            });
        } else if ((!isOpen || !isMobile) && modalIdRef.current) {
            unregisterModalRef.current(modalIdRef.current);
            modalIdRef.current = null;
        }
    }, [isOpen, isMobile]);

    useEffect(() => {
        return () => {
            if (modalIdRef.current) {
                unregisterModalRef.current(modalIdRef.current);
                modalIdRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        if (!isOpen || !isMobile) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !disableClose) {
                e.stopPropagation();
                onCloseRef.current?.();
            }
        };

        document.addEventListener('keydown', handleKeyDown, true);
        return () => {
            document.body.style.overflow = prevOverflow || 'unset';
            document.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen, isMobile, disableClose]);

    if (!isOpen) return null;

    const handleOptionClick = (option) => {
        if (option.disabled || option.loading) return;
        if (option.onClick) {
            option.onClick();
        }
        const shouldClose = option.closeOnSelect !== undefined ? option.closeOnSelect : closeOnSelect;
        if (shouldClose && onClose) {
            onClose();
        }
    };

    if (!isMobile) {
        return (
            <ModalCentro
                isOpen={isOpen}
                onClose={onClose}
                title={title}
                hideFooter={true}
                hideClose={!title}
                disableClose={disableClose}
                contentStyle={{ padding: title ? '10px 20px 20px 20px' : '20px' }}
            >
                {validOptions.map((option, index) => (
                    <Boton
                        key={index}
                        label={option.label}
                        iconName={option.icon}
                        className={option.className || 'btn-input'}
                        loading={option.loading}
                        disabled={option.disabled}
                        onClick={() => handleOptionClick(option)}
                    />
                ))}
                {children}
            </ModalCentro>
        );
    }

    return createPortal(
        <div
            className={styles.mobileOverlay}
            style={zIndex ? { zIndex } : undefined}
            onClick={disableClose ? undefined : onClose}
        >
            <div
                className={styles.mobileSheet}
                onClick={(e) => e.stopPropagation()}
            >
                {(title || onBack || showClose) && (
                    <div className={styles.sheetHeader}>
                        <div className={styles.sheetTitleRow}>
                            {onBack && (
                                <button
                                    type="button"
                                    className={styles.backBtn}
                                    onClick={onBack}
                                    aria-label="Volver"
                                >
                                    <BoxIcon name="chevron-left" color="currentColor" size={20} />
                                </button>
                            )}
                            {title && (
                                <h2 className={styles.sheetTitle}>
                                    {typeof title === 'string' ? title.toUpperCase() : title}
                                </h2>
                            )}
                        </div>
                        <button
                            type="button"
                            className={styles.closeBtn}
                            onClick={disableClose ? undefined : onClose}
                            style={{ opacity: disableClose ? 0.5 : 1, cursor: disableClose ? 'not-allowed' : 'pointer' }}
                            aria-label="Cerrar"
                        >
                            <BoxIcon name="x" color="#999" />
                        </button>
                    </div>
                )}
                <div className={styles.sheetList}>
                    {header && <div className={styles.sheetHeaderContent}>{header}</div>}
                    {validOptions.map((option, index) => (
                        <button
                            key={index}
                            type="button"
                            className={`${styles.menuItem} ${option.active ? styles.activeItem : ''} ${option.disabled || option.loading ? styles.disabledItem : ''}`}
                            style={option.color ? { color: option.color } : undefined}
                            onClick={() => handleOptionClick(option)}
                            disabled={option.disabled || option.loading}
                        >
                            {option.loading ? (
                                <span className={styles.itemIcon} style={option.color ? { color: option.color } : undefined}>
                                    <i className="bx bx-loader-alt bx-spin" />
                                </span>
                            ) : option.icon ? (
                                <span className={styles.itemIcon} style={option.color ? { color: option.color } : undefined}>
                                    <BoxIcon name={option.icon} color="currentColor" size={18} />
                                </span>
                            ) : null}
                            <span className={styles.itemLabel}>{option.label}</span>
                            {option.rightIcon && (
                                <span className={styles.itemRightIcon}>
                                    <BoxIcon name={option.rightIcon} color="#999" size={18} />
                                </span>
                            )}
                        </button>
                    ))}
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ModalDesplegable;
