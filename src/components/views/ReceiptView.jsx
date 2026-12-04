import React, { useState, useEffect } from 'react';
import { BoxIcon } from 'boxicons-react';
import ModalCentro from '../common/modals/ModalCentro';
import ModalDesplegable from '../common/modals/ModalDesplegable';
import Accordion from '../common/widgets/Accordion';
import Skeleton from '../common/widgets/Skeleton';
import Boton from '../common/botones/Boton';
import BotonIcon from '../common/botones/BotonIcon';
import Link from '../common/outputs/Link';
import MenuDesplegable from '../common/widgets/MenuDesplegable';
import useCollapseHeight from '../../hooks/useCollapseHeight';
import { useLayout } from '../../context/LayoutContext';
import styles from './ReceiptView.module.css';

/**
 * Vista modal reutilizable con diseño de comprobante/recibo.
 * Utiliza ModalCentro como base (overlay, portal, cierre y botón X)
 * y recibe toda la información de cada sección por props.
 */
const ReceiptView = ({
    isOpen,
    onClose,
    width = '420px',
    disableClose = false,
    loading = false,
    receipt = false,

    // Badge superior izquierdo de estado
    statusText,
    statusType = 'success', // 'success' | 'error' | 'warning' | 'info'

    // Encabezado central (icono + título + subtítulo)
    icon = 'check',
    iconType,
    title,
    subtitle,

    // Bloque destacado de monto y método
    totalLabel = 'TOTAL COBRADO',
    totalValue,
    badgeLabel,
    badgeIcon,

    // Fila de ID de comprobante
    receiptIdLabel = 'ID de Comprobante',
    receiptId,
    copyable = true,
    onCopy,

    // Acordeón desplegable de detalles adicionales (PC) y modal desplegable (mobile)
    detailsTitle = 'Ver desglose y detalles financieros',
    detailsIcon = 'info-circle',
    defaultDetailsOpen = false,
    detailsDisabled = false,
    detailsContent,
    mobileDetailsContent,
    detailsModalTitle,
    children,

    // Botón principal inferior (primario)
    primaryButtonLabel,
    primaryButtonIcon = 'shopping-bag',
    primaryButtonClassName = 'btn-primary',
    onPrimaryClick,
    primaryButtonLoading = false,
    primaryButtonDisabled = false,

    // Icon buttons al lado izquierdo y derecho del botón principal
    leftIconActions = [],
    iconActions,
    showIconActions = true,
    downloadIcon = 'download',
    downloadTooltip = 'Descargar',
    onDownload,
    downloadDisabled = false,
    menuIcon = 'dots-vertical-rounded',
    menuTitle = 'Opciones',
    menuTooltip = 'Opciones',
    menuClassName = 'btn-primary',
    onMenu,
    menuOptions,
    menuPosition = 'top',
    menuAlign = 'end',
    menuLoading = false,
    menuDisabled = false,

    // Botones secundarios inferiores opcionales
    secondaryActions,
    showActions = true,
    alwaysShowPrimaryButton = false
}) => {
    const { isLargeScreen } = useLayout();
    const isMobile = !isLargeScreen;

    const [copied, setCopied] = useState(false);
    const [detailsOpen, setDetailsOpen] = useState(defaultDetailsOpen);
    const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
    const isAccordionOpen = !isMobile && detailsOpen;
    const { collapseRef: amountCollapseRef, onCollapseTransitionEnd: onAmountTransitionEnd } = useCollapseHeight(!isAccordionOpen);

    useEffect(() => {
        if (!isOpen) {
            setDetailsOpen(defaultDetailsOpen);
            setMobileDetailsOpen(false);
        }
    }, [isOpen, defaultDetailsOpen]);

    useEffect(() => {
        if (!isMobile) {
            setMobileDetailsOpen(false);
        }
    }, [isMobile]);

    const resolvedIconType = iconType || statusType;
    const isDetailsDisabled = Boolean(loading || detailsDisabled);
    const accordionBody = detailsContent !== undefined ? detailsContent : children;
    const mobileDetailsBody = mobileDetailsContent !== undefined ? mobileDetailsContent : accordionBody;
    const hasDetails = isMobile ? Boolean(mobileDetailsBody) : Boolean(accordionBody);
    const resolvedDetailsModalTitle = detailsModalTitle !== undefined
        ? detailsModalTitle
        : (typeof detailsTitle === 'string'
            ? detailsTitle.replace(/^ver\s+/i, '').replace(/^./, (c) => c.toUpperCase())
            : undefined);

    const handleCopy = async () => {
        if (!receiptId) return;
        const textToCopy = String(receiptId);
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(textToCopy);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = textToCopy;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            setCopied(true);
            if (onCopy) onCopy(textToCopy);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            if (onCopy) onCopy(textToCopy);
        }
    };

    const resolvedIconActions = Array.isArray(iconActions)
        ? iconActions
        : showIconActions
            ? [
                downloadIcon && {
                    iconName: downloadIcon,
                    tooltip: downloadTooltip,
                    className: primaryButtonClassName,
                    onClick: onDownload,
                    disabled: downloadDisabled
                },
                menuIcon && {
                    iconName: menuIcon,
                    title: menuTitle,
                    tooltip: menuTooltip,
                    tooltipAlign: 'end',
                    className: menuClassName,
                    onClick: onMenu,
                    options: menuOptions,
                    position: menuPosition,
                    align: menuAlign,
                    loading: menuLoading,
                    disabled: menuDisabled
                }
            ].filter(Boolean)
            : [];

    const resolvedLeftIconActions = Array.isArray(leftIconActions) ? leftIconActions.filter(Boolean) : [];
    const resolvedSecondaryActions = Array.isArray(secondaryActions) ? secondaryActions : [];
    const effectiveLeftIconActions = showActions ? resolvedLeftIconActions : [];
    const effectiveIconActions = showActions ? resolvedIconActions : [];
    const effectiveSecondaryActions = showActions ? resolvedSecondaryActions : [];
    const showPrimaryButton = Boolean(primaryButtonLabel && (showActions || alwaysShowPrimaryButton));
    const hasVisibleActions = Boolean(
        showPrimaryButton ||
        effectiveLeftIconActions.length > 0 ||
        effectiveIconActions.length > 0 ||
        effectiveSecondaryActions.length > 0
    );

    const renderIconAction = (action, index, defaultAlign = 'center') => {
        if (Array.isArray(action.options)) {
            return (
                <MenuDesplegable
                    key={index}
                    isIconButton={!action.fullWidth}
                    label={action.fullWidth ? (action.title || menuTitle) : undefined}
                    fullWidth={!!action.fullWidth}
                    uppercase={true}
                    iconName={action.iconName}
                    className={action.className || primaryButtonClassName}
                    tooltip={action.tooltip}
                    tooltipAlign={action.tooltipAlign || defaultAlign}
                    options={action.options}
                    position={action.position || menuPosition}
                    align={action.align || menuAlign}
                    loading={action.loading}
                    disabled={action.disabled}
                    style={action.fullWidth ? undefined : { marginBottom: 0 }}
                />
            );
        }
        return (
            <BotonIcon
                key={index}
                iconName={action.iconName}
                className={action.className || primaryButtonClassName}
                tooltip={action.tooltip}
                tooltipAlign={action.tooltipAlign || defaultAlign}
                onClick={action.onClick}
                loading={action.loading}
                disabled={action.disabled}
                style={{ marginBottom: 0 }}
            />
        );
    };

    const renderIconNode = (iconProp, className, size = 15) => {
        if (!iconProp) return null;
        if (typeof iconProp === 'string') {
            return <BoxIcon name={iconProp} color="currentColor" size={size} className={className} />;
        }
        return iconProp;
    };

    return (
        <>
        <ModalCentro
            isOpen={isOpen}
            onClose={onClose}
            title=""
            hideFooter={true}
            width={width}
            disableClose={disableClose}
            receipt={receipt}
            modalClassName={receipt ? '' : styles.receiptModalCard}
            contentStyle={{ padding: '26px 24px 24px 24px', gap: 0 }}
        >
            {/* Hero central: icono circular + título + subtítulo + badge de estado */}
            <div className={styles.hero}>
                {icon && (
                    <div className={`${styles.heroIconCircle} ${styles[resolvedIconType] || styles.success}`}>
                        {renderIconNode(icon, styles.heroIcon, 24)}
                    </div>
                )}
                {title && <h2 className={styles.title}>{title}</h2>}
                {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                {statusText && (
                    <span className={`${styles.statusBadge} ${styles[statusType] || styles.success}`}>
                        <span className={styles.statusDot} />
                        <span>{statusText}</span>
                    </span>
                )}
            </div>

            {/* Caja de monto total y pill secundario (se oculta en transición al abrir detalles en PC) */}
            {(totalValue !== undefined && totalValue !== null) && (
                <div
                    ref={amountCollapseRef}
                    className={`${styles.amountCollapse} ${isAccordionOpen ? styles.amountCollapsed : ''}`}
                    onTransitionEnd={onAmountTransitionEnd}
                    aria-hidden={isAccordionOpen}
                >
                    <div className={styles.amountInner}>
                        <div className={styles.amountBox}>
                            {totalLabel && <span className={styles.totalLabel}>{totalLabel}</span>}
                            <div className={styles.totalValue}>
                                {loading ? <Skeleton width="130px" height="34px" /> : totalValue}
                            </div>
                            {badgeLabel && (
                                <div className={styles.methodPill}>
                                    {badgeIcon && (
                                        <span className={styles.methodIcon}>
                                            {renderIconNode(badgeIcon, undefined, 14)}
                                        </span>
                                    )}
                                    <span>{badgeLabel}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Fila de ID de Comprobante */}
            {receiptId && (
                <div className={styles.receiptIdRow}>
                    <span className={styles.receiptIdLabel}>{receiptIdLabel}</span>
                    <div className={styles.receiptIdRight}>
                        <span className={styles.receiptIdCode}>{receiptId}</span>
                        {copyable && (
                            <button
                                type="button"
                                className={styles.copyBtn}
                                onClick={handleCopy}
                                title={copied ? 'Copiado' : 'Copiar ID'}
                                aria-label="Copiar ID de comprobante"
                            >
                                <BoxIcon name={copied ? 'check' : 'copy'} color="currentColor" size={14} />
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Detalles desplegables: Link + ModalDesplegable en mobile, Accordion en PC */}
            {hasDetails && (
                <div className={styles.detailsSection}>
                    {isMobile ? (
                        <div className={styles.mobileDetailsTrigger}>
                            <Link
                                text={detailsTitle}
                                iconStart={typeof detailsIcon === 'string' ? detailsIcon : undefined}
                                iconEnd="right-arrow-alt"
                                onClick={() => {
                                    if (!isDetailsDisabled) {
                                        setMobileDetailsOpen(true);
                                    }
                                }}
                                readOnly={isDetailsDisabled}
                                align="flex-start"
                            />
                        </div>
                    ) : (
                        <Accordion
                            title={detailsTitle}
                            icon={detailsIcon}
                            variant="receipt"
                            isOpen={detailsOpen}
                            onToggle={setDetailsOpen}
                        >
                            <div className={styles.detailsInner}>
                                {accordionBody}
                            </div>
                        </Accordion>
                    )}
                </div>
            )}

            {/* Botones de acción inferiores */}
            {hasVisibleActions && (
                <div className={styles.actionsSection}>
                    {(showPrimaryButton || effectiveLeftIconActions.length > 0 || effectiveIconActions.length > 0) && (
                        loading ? (
                            <Skeleton width="100%" height="40px" style={{ borderRadius: '5px' }} />
                        ) : (
                            <div className={styles.primaryRow}>
                                {effectiveLeftIconActions.map((action, index) =>
                                    renderIconAction(action, `left-${index}`, index === 0 ? 'start' : 'center')
                                )}
                                {showPrimaryButton && (
                                    <Boton
                                        label={primaryButtonLabel}
                                        iconName={typeof primaryButtonIcon === 'string' ? primaryButtonIcon : undefined}
                                        className={primaryButtonClassName}
                                        style={{ flex: 1 }}
                                        onClick={onPrimaryClick}
                                        loading={primaryButtonLoading}
                                        disabled={primaryButtonDisabled}
                                        uppercase={false}
                                    />
                                )}
                                {effectiveIconActions.map((action, index) => {
                                    const onlyMenuAction = !showPrimaryButton
                                        && effectiveLeftIconActions.length === 0
                                        && effectiveIconActions.length === 1
                                        && Array.isArray(action.options);
                                    return renderIconAction(
                                        onlyMenuAction ? { ...action, fullWidth: true } : action,
                                        `right-${index}`,
                                        index === effectiveIconActions.length - 1 ? 'end' : 'center'
                                    );
                                })}
                            </div>
                        )
                    )}

                    {effectiveSecondaryActions.length > 0 && (
                        <div
                            className={styles.secondaryGrid}
                            style={{
                                gridTemplateColumns: `repeat(${Math.min(effectiveSecondaryActions.length, 2)}, minmax(0, 1fr))`
                            }}
                        >
                            {effectiveSecondaryActions.map((action, index) => (
                                <Boton
                                    key={index}
                                    label={action.label}
                                    iconName={typeof action.icon === 'string' ? action.icon : undefined}
                                    className="btn-soft"
                                    onClick={action.onClick}
                                    loading={action.loading}
                                    disabled={action.disabled}
                                    uppercase={false}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </ModalCentro>

        {isMobile && mobileDetailsBody && (
            <ModalDesplegable
                isOpen={isOpen && mobileDetailsOpen}
                onClose={() => setMobileDetailsOpen(false)}
                title={resolvedDetailsModalTitle}
                showClose={true}
                zIndex={10020}
            >
                <div className={styles.mobileDetailsModalBody}>
                    {mobileDetailsBody}
                </div>
            </ModalDesplegable>
        )}
    </>
    );
};

export default ReceiptView;
