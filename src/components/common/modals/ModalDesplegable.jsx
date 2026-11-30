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
    options = [],
    children,
    disableClose = false,
    closeOnSelect = false
}) => {
    const { isLargeScreen } = useLayout();
    const { registerModal, unregisterModal } = useModalStack();
    const isMobile = !isLargeScreen;
    const modalIdRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const registerModalRef = useRef(registerModal);
    const unregisterModalRef = useRef(unregisterModal);
    onCloseRef.current = onClose;
    registerModalRef.current = registerModal;
    unregisterModalRef.current = unregisterModal;

    const validOptions = (options || []).filter(Boolean);

    useEffect(() => {
        if (isOpen && isMobile && !modalIdRef.current) {
            const modalId = `modal-desplegable-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            modalIdRef.current = modalId;
            registerModalRef.current(modalId, () => {
                if (!disableClose && onCloseRef.current) onCloseRef.current();
            });
        } else if ((!isOpen || !isMobile) && modalIdRef.current) {
            unregisterModalRef.current(modalIdRef.current);
            modalIdRef.current = null;
        }
    }, [isOpen, isMobile, disableClose]);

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
            onClick={disableClose ? undefined : onClose}
        >
            <div
                className={styles.mobileSheet}
                onClick={(e) => e.stopPropagation()}
            >
                {title && (
                    <div className={styles.sheetHeader}>
                        <h2 className={styles.sheetTitle}>
                            {typeof title === 'string' ? title.toUpperCase() : title}
                        </h2>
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
                    {validOptions.map((option, index) => (
                        <button
                            key={index}
                            type="button"
                            className={`${styles.menuItem} ${option.disabled || option.loading ? styles.disabledItem : ''}`}
                            onClick={() => handleOptionClick(option)}
                            disabled={option.disabled || option.loading}
                        >
                            {option.loading ? (
                                <span className={styles.itemIcon}>
                                    <i className="bx bx-loader-alt bx-spin" />
                                </span>
                            ) : option.icon ? (
                                <span className={styles.itemIcon}>
                                    <BoxIcon name={option.icon} color="currentColor" size={18} />
                                </span>
                            ) : null}
                            <span className={styles.itemLabel}>{option.label}</span>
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
