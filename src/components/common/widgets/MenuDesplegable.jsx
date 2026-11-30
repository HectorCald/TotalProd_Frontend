import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { BoxIcon } from 'boxicons-react';
import Boton from '../botones/Boton';
import BotonIcon from '../botones/BotonIcon';
import Link from '../outputs/Link';
import { useLayout } from '../../../context/LayoutContext';
import { useModalStack } from '../../../context/ModalStackContext';
import styles from './MenuDesplegable.module.css';

const normalizePosition = (pos) => {
    const map = {
        arriba: 'top',
        abajo: 'bottom',
        izquierda: 'left',
        derecha: 'right'
    };
    return map[pos] || pos || 'bottom';
};

const getAnchorCorner = (pos, align) => {
    if (pos === 'top') {
        if (align === 'start') return 'bottom-left';
        if (align === 'end') return 'bottom-right';
        return 'bottom-center';
    }
    if (pos === 'bottom') {
        if (align === 'start') return 'top-left';
        if (align === 'end') return 'top-right';
        return 'top-center';
    }
    if (pos === 'left') {
        if (align === 'start') return 'top-right';
        if (align === 'end') return 'bottom-right';
        return 'center-right';
    }
    if (align === 'start') return 'top-left';
    if (align === 'end') return 'bottom-left';
    return 'center-left';
};

/**
 * Botón con menú desplegable basado en Boton y BotonIcon.
 * Soporta apertura hacia arriba, abajo, izquierda o derecha mediante la prop `position`.
 */
const MenuDesplegable = ({
    // Trigger: usa Link cuando `isLinkTrigger` / `triggerType="link"` es true,
    // BotonIcon cuando `isIconButton` es true o no se envía `label`, o Boton por defecto.
    triggerType = 'button', // 'button' | 'link'
    isLinkTrigger = false,
    renderTrigger,
    linkIconStart,
    linkIconEnd = 'right-arrow-alt',
    isIconButton,
    label,
    className = 'btn-primary',
    iconName,
    buttonIcon,
    icon,
    loading = false,
    disabled = false,
    readOnly = false,
    style,
    uppercase = true,
    tooltip,
    tooltipPosition = 'top',
    tooltipAlign = 'center',

    // Menú / contenido personalizado
    options = [],
    customContent,
    renderContent,
    children,
    position = 'bottom', // 'top' | 'bottom' | 'left' | 'right' (o 'arriba' | 'abajo' | 'izquierda' | 'derecha')
    align = 'end', // 'start' | 'center' | 'end'
    offset = 8,
    minWidth,
    maxWidth,
    fullWidth = false,
    onOpenChange
}) => {
    const { isLargeScreen } = useLayout();
    const { registerModal, unregisterModal } = useModalStack();
    const isMobile = !isLargeScreen;

    const [isOpen, setIsOpen] = useState(false);
    const [menuCoords, setMenuCoords] = useState({ top: 0, left: 0, ready: false });
    const triggerRef = useRef(null);
    const menuRef = useRef(null);
    const modalIdRef = useRef(null);
    const registerModalRef = useRef(registerModal);
    const unregisterModalRef = useRef(unregisterModal);
    registerModalRef.current = registerModal;
    unregisterModalRef.current = unregisterModal;

    const resolvedPosition = normalizePosition(position);
    const anchorCorner = getAnchorCorner(resolvedPosition, align);
    const useLinkTrigger = isLinkTrigger || triggerType === 'link';
    const useIconTrigger = !useLinkTrigger && (isIconButton ?? !label);
    const validOptions = (options || []).filter(Boolean);
    const hasCustomContent = Boolean(customContent || renderContent || children);
    const canOpen = hasCustomContent || validOptions.length > 0;

    const handleClose = useCallback(() => {
        setIsOpen(false);
    }, []);

    useEffect(() => {
        if (onOpenChange) onOpenChange(isOpen);
    }, [isOpen, onOpenChange]);

    // Registrar en el stack de modales cuando abre en mobile como bottom-sheet
    useEffect(() => {
        if (isOpen && isMobile && !modalIdRef.current) {
            const modalId = `menu-desplegable-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            modalIdRef.current = modalId;
            registerModalRef.current(modalId, handleClose);
        } else if ((!isOpen || !isMobile) && modalIdRef.current) {
            unregisterModalRef.current(modalIdRef.current);
            modalIdRef.current = null;
        }
    }, [isOpen, isMobile, handleClose]);

    useEffect(() => {
        return () => {
            if (modalIdRef.current) {
                unregisterModalRef.current(modalIdRef.current);
                modalIdRef.current = null;
            }
        };
    }, []);

    const calculatePosition = useCallback(() => {
        if (!triggerRef.current || !menuRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();
        // Usar offsetWidth/offsetHeight para evitar que scale(0.97) altere las dimensiones reales
        const menuWidth = menuRef.current.offsetWidth;
        const menuHeight = menuRef.current.offsetHeight;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const pad = 8;

        let top = 0;
        let left = 0;

        if (resolvedPosition === 'top' || resolvedPosition === 'bottom') {
            top = resolvedPosition === 'top'
                ? rect.top - menuHeight - offset
                : rect.bottom + offset;

            if (align === 'start') {
                left = rect.left;
            } else if (align === 'center') {
                left = rect.left + (rect.width - menuWidth) / 2;
            } else {
                left = rect.right - menuWidth;
            }
        } else {
            left = resolvedPosition === 'left'
                ? rect.left - menuWidth - offset
                : rect.right + offset;

            if (align === 'start') {
                top = rect.top;
            } else if (align === 'center') {
                top = rect.top + (rect.height - menuHeight) / 2;
            } else {
                top = rect.bottom - menuHeight;
            }
        }

        // Mantener dentro del viewport
        if (left < pad) left = pad;
        if (left + menuWidth > vw - pad) left = Math.max(pad, vw - menuWidth - pad);
        if (top < pad) top = pad;
        if (top + menuHeight > vh - pad) top = Math.max(pad, vh - menuHeight - pad);

        setMenuCoords({ top, left, ready: true });
    }, [resolvedPosition, align, offset]);

    useEffect(() => {
        if (!isOpen) {
            setMenuCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
            return;
        }

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setIsOpen(false);
            }
        };

        document.addEventListener('keydown', handleKeyDown, true);

        if (isMobile) {
            return () => {
                document.removeEventListener('keydown', handleKeyDown, true);
            };
        }

        const rafId = requestAnimationFrame(() => {
            calculatePosition();
        });

        const handleOutsideClick = (e) => {
            if (
                triggerRef.current?.contains(e.target) ||
                menuRef.current?.contains(e.target)
            ) {
                return;
            }
            setIsOpen(false);
        };

        const handleReposition = () => calculatePosition();

        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('resize', handleReposition);
        window.addEventListener('scroll', handleReposition, true);

        let resizeObserver = null;
        let resizeRafId = null;
        if (typeof ResizeObserver !== 'undefined' && menuRef.current) {
            resizeObserver = new ResizeObserver(() => {
                if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
                resizeRafId = requestAnimationFrame(() => {
                    resizeRafId = null;
                    calculatePosition();
                });
            });
            resizeObserver.observe(menuRef.current);
        }

        return () => {
            cancelAnimationFrame(rafId);
            if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
            if (resizeObserver) resizeObserver.disconnect();
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('resize', handleReposition);
            window.removeEventListener('scroll', handleReposition, true);
        };
    }, [isOpen, isMobile, calculatePosition]);

    const handleToggle = () => {
        if (disabled || readOnly || loading || !canOpen) return;
        setIsOpen((prev) => !prev);
    };

    const handleOptionClick = (option) => {
        if (option.disabled || option.loading) return;
        setIsOpen(false);
        if (option.onClick) option.onClick();
    };

    const renderCustomBody = () => {
        if (typeof renderContent === 'function') {
            return renderContent(handleClose);
        }
        return customContent || children;
    };

    return (
        <>
            <div ref={triggerRef} className={`${styles.triggerWrapper} ${fullWidth ? styles.fullWidth : ''}`}>
                {typeof renderTrigger === 'function' ? (
                    renderTrigger({
                        onClick: handleToggle,
                        isOpen,
                        disabled: disabled || readOnly || loading || !canOpen
                    })
                ) : useLinkTrigger ? (
                    <Link
                        text={label}
                        iconStart={linkIconStart ?? iconName ?? buttonIcon}
                        iconEnd={linkIconEnd}
                        onClick={handleToggle}
                        readOnly={disabled || readOnly || loading || !canOpen}
                        style={style}
                    />
                ) : useIconTrigger ? (
                    <BotonIcon
                        onClick={handleToggle}
                        className={className}
                        loading={loading}
                        disabled={disabled || !canOpen}
                        readOnly={readOnly}
                        style={style}
                        buttonIcon={buttonIcon}
                        iconName={iconName}
                        tooltip={isOpen ? undefined : tooltip}
                        tooltipPosition={tooltipPosition}
                        tooltipAlign={tooltipAlign}
                    />
                ) : (
                    <Boton
                        label={label}
                        onClick={handleToggle}
                        className={className}
                        icon={icon}
                        iconName={iconName || buttonIcon}
                        loading={loading}
                        disabled={disabled || !canOpen}
                        readOnly={readOnly}
                        style={style}
                        uppercase={uppercase}
                    />
                )}
            </div>

            {isOpen && canOpen && createPortal(
                (() => {
                    const renderMenuItems = (iconSize, extraItemClass = '') => (
                        validOptions.map((option, index) => (
                            <button
                                key={index}
                                type="button"
                                className={`${styles.menuItem} ${extraItemClass} ${option.disabled ? styles.disabledItem : ''}`}
                                onClick={() => handleOptionClick(option)}
                                disabled={option.disabled || option.loading}
                            >
                                {option.icon && (
                                    <span className={styles.itemIcon}>
                                        <BoxIcon name={option.icon} color="currentColor" size={iconSize} />
                                    </span>
                                )}
                                <span className={styles.itemLabel}>{option.label}</span>
                            </button>
                        ))
                    );

                    return isMobile ? (
                        <div
                            className={styles.mobileOverlay}
                            onClick={handleClose}
                        >
                            <div
                                className={styles.mobileSheet}
                                onClick={(e) => e.stopPropagation()}
                            >
                                {hasCustomContent ? (
                                    <div className={styles.mobileCustomContent}>
                                        {renderCustomBody()}
                                    </div>
                                ) : (
                                    <div className={styles.sheetList}>
                                        {renderMenuItems(18, styles.mobileMenuItem)}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div
                            ref={menuRef}
                            className={`${styles.menu} ${styles[`pos-${resolvedPosition}`]} ${styles[`corner-${anchorCorner}`]} ${menuCoords.ready ? styles.visible : ''}`}
                            style={{
                                top: `${menuCoords.top}px`,
                                left: `${menuCoords.left}px`,
                                ...(minWidth ? { minWidth: `${minWidth}px` } : {}),
                                ...(maxWidth ? { maxWidth: `${maxWidth}px`, width: `${maxWidth}px` } : {})
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {hasCustomContent ? (
                                <div className={styles.customContent}>
                                    {renderCustomBody()}
                                </div>
                            ) : (
                                renderMenuItems(16)
                            )}
                        </div>
                    );
                })(),
                document.body
            )}
        </>
    );
};

export default MenuDesplegable;
