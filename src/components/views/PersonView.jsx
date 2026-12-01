import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { BoxIcon } from 'boxicons-react';
import ModalCentro from '../common/modals/ModalCentro';
import Skeleton from '../common/widgets/Skeleton';
import Boton from '../common/botones/Boton';
import BotonIcon from '../common/botones/BotonIcon';
import MenuDesplegable from '../common/widgets/MenuDesplegable';
import Tooltip from '../common/outputs/Tooltip';
import Link from '../common/outputs/Link';
import styles from './PersonView.module.css';

const getInitials = (text) => {
    if (!text || typeof text !== 'string') return '?';
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const copyTextToClipboard = async (value) => {
    const text = String(value);
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
};

const AutoFitMetricValue = ({ children }) => {
    const wrapRef = useRef(null);
    const textRef = useRef(null);
    const [fitState, setFitState] = useState({ fontSize: null, allowWrap: false });

    useLayoutEffect(() => {
        const wrapEl = wrapRef.current;
        const textEl = textRef.current;
        if (!wrapEl || !textEl) return;

        const fit = () => {
            const available = wrapEl.clientWidth;
            if (!available) return;

            textEl.style.fontSize = '';
            textEl.style.whiteSpace = 'nowrap';

            const baseSize = parseFloat(window.getComputedStyle(textEl).fontSize) || 16;
            const minSize = 10.5;
            let nextSize = baseSize;

            if (textEl.scrollWidth > available) {
                const ratio = available / textEl.scrollWidth;
                nextSize = Math.max(minSize, Math.floor(baseSize * ratio * 10) / 10);
                textEl.style.fontSize = `${nextSize}px`;

                while (textEl.scrollWidth > available && nextSize > minSize) {
                    nextSize = Math.max(minSize, Number((nextSize - 0.5).toFixed(1)));
                    textEl.style.fontSize = `${nextSize}px`;
                }
            }

            const stillOverflows = textEl.scrollWidth > available;
            textEl.style.whiteSpace = stillOverflows ? 'normal' : 'nowrap';

            const nextFontSize = nextSize < baseSize ? nextSize : null;
            setFitState((prev) => (
                prev.fontSize === nextFontSize && prev.allowWrap === stillOverflows
                    ? prev
                    : { fontSize: nextFontSize, allowWrap: stillOverflows }
            ));
        };

        fit();

        if (typeof ResizeObserver !== 'undefined') {
            let rafId = null;
            const observer = new ResizeObserver(() => {
                if (rafId !== null) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    fit();
                });
            });
            observer.observe(wrapEl);
            return () => {
                if (rafId !== null) cancelAnimationFrame(rafId);
                observer.disconnect();
            };
        }
    }, [children]);

    return (
        <div ref={wrapRef} className={styles.metricValueWrap}>
            <span
                ref={textRef}
                className={styles.metricValueInner}
                style={{
                    ...(fitState.fontSize ? { fontSize: `${fitState.fontSize}px` } : {}),
                    whiteSpace: fitState.allowWrap ? 'normal' : 'nowrap'
                }}
            >
                {children}
            </span>
        </div>
    );
};

/**
 * Vista modal reutilizable para mostrar el perfil resumido de cualquier persona
 * (clientes, personal, proveedores, etc.). Mantiene consistencia visual y de
 * acciones con ReceiptView sin acoplarse a un módulo específico.
 */
const PersonView = ({
    isOpen,
    onClose,
    width = '420px',
    disableClose = false,
    loading = false,

    // Barra superior
    statusText,
    statusType = 'success', // 'success' | 'error' | 'warning' | 'info' | 'primary'
    showStatusDot = true,

    // Encabezado de identidad
    avatarText,
    avatarIcon = 'user',
    avatarStatusType,
    showAvatarDot = false,
    title,
    badge, // string | { label, type }
    subtitle,

    // Cuadrantes de métricas / resumen
    // [{ label, value, caption, valueTone, captionTone, mono, onClick, dropdown }]
    showMetrics = true,
    metrics = [],

    // Bloque combinado opcional (contacto + ubicación en una sola tarjeta)
    infoSection,

    // Bloque de contacto
    // { title, badge, items: [{ icon, label, value, copyable, copyValue, onCopy, actions }] }
    contactSection,

    // Bloque de ubicación
    // { title, icon, actionLabel, actionIcon, onAction, actionDisabled, fields: [{ label, value }], detailLabel, detailValue, detailIcon }
    locationSection,

    // Secciones adicionales configurables (tarjetas con items, fields o groups)
    extraSections = [],

    // Bloque de notas / observaciones
    // { title, text, emptyText }
    notesSection,

    // Contenido adicional opcional
    children,

    // Botón principal inferior (consistente con ReceiptView)
    primaryButtonLabel,
    primaryButtonIcon = 'edit',
    primaryButtonClassName = 'btn-primary',
    onPrimaryClick,
    primaryButtonLoading = false,
    primaryButtonDisabled = false,

    // Icon buttons al lado izquierdo y derecho del botón principal
    leftIconActions = [],
    iconActions,
    showIconActions = true,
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
    showActions = true
}) => {
    const [copiedKey, setCopiedKey] = useState(null);

    useEffect(() => {
        if (!isOpen) {
            setCopiedKey(null);
        }
    }, [isOpen]);

    const handleCopy = async (key, value, onCopyCallback) => {
        if (value === undefined || value === null || value === '') return;
        const text = String(value);
        try {
            await copyTextToClipboard(text);
        } catch {
            // Fallback silencioso; aun así notificamos si se proveyó callback
        }
        setCopiedKey(key);
        if (onCopyCallback) onCopyCallback(text);
        setTimeout(() => {
            setCopiedKey((prev) => (prev === key ? null : prev));
        }, 1800);
    };

    const renderIcon = (iconProp, size = 16, className) => {
        if (!iconProp) return null;
        if (typeof iconProp === 'string') {
            return <BoxIcon name={iconProp} color="currentColor" size={size} className={className} />;
        }
        return iconProp;
    };

    const resolvedAvatarText = avatarText || getInitials(title);
    const resolvedAvatarDotType = avatarStatusType || statusType;
    const validMetrics = Array.isArray(metrics) ? metrics.filter(Boolean) : [];
    const validMenuOptions = Array.isArray(menuOptions) ? menuOptions.filter(Boolean) : [];
    const hasMenuAction = validMenuOptions.length > 0 || Boolean(onMenu);

    const resolvedIconActions = Array.isArray(iconActions)
        ? iconActions.filter(Boolean)
        : showIconActions && hasMenuAction && menuIcon
            ? [
                {
                    iconName: menuIcon,
                    title: menuTitle,
                    tooltip: menuTooltip,
                    tooltipAlign: 'end',
                    className: menuClassName,
                    onClick: onMenu,
                    options: validMenuOptions.length > 0 ? validMenuOptions : undefined,
                    position: menuPosition,
                    align: menuAlign,
                    loading: menuLoading,
                    disabled: menuDisabled
                }
            ]
            : [];

    const resolvedLeftIconActions = Array.isArray(leftIconActions) ? leftIconActions.filter(Boolean) : [];
    const resolvedSecondaryActions = Array.isArray(secondaryActions) ? secondaryActions.filter(Boolean) : [];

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

    const badgeObj = typeof badge === 'string' ? { label: badge, type: 'primary' } : badge;
    const resolveBadgeObj = (rawBadge) => (
        typeof rawBadge === 'string' ? { label: rawBadge, type: 'primary' } : rawBadge
    );
    const contactBadgeObj = resolveBadgeObj(contactSection?.badge);
    const infoBadgeObj = resolveBadgeObj(infoSection?.badge);

    const renderContactItems = (items = [], keyPrefix = 'contact') => {
        const validItems = Array.isArray(items) ? items.filter(Boolean) : [];
        if (validItems.length === 0) return null;

        return (
            <div className={styles.contactList}>
                {validItems.map((item, idx) => {
                    const itemKey = `${keyPrefix}-${idx}`;
                    const isCopied = copiedKey === itemKey;
                    const copyTarget = item.copyValue !== undefined ? item.copyValue : item.value;
                    const itemActions = Array.isArray(item.actions) ? item.actions.filter(Boolean) : [];

                    return (
                        <div key={itemKey} className={styles.contactRow}>
                            <div className={styles.contactLeft}>
                                {item.icon && (
                                    <div className={styles.contactIconBox}>
                                        {renderIcon(item.icon, 17)}
                                    </div>
                                )}
                                <div className={styles.contactText}>
                                    {item.label && <span className={styles.fieldLabel}>{item.label}</span>}
                                    <span className={styles.contactValue}>{item.value}</span>
                                </div>
                            </div>

                            {(item.copyable || itemActions.length > 0) && (
                                <div className={styles.contactActions}>
                                    {item.copyable && copyTarget && (
                                        <Tooltip text={isCopied ? 'Copiado' : 'Copiar'} position="top" align="center">
                                            <button
                                                type="button"
                                                className={`${styles.squareActionBtn} ${isCopied ? styles.copied : ''}`}
                                                onClick={() => handleCopy(itemKey, copyTarget, item.onCopy)}
                                                aria-label={`Copiar ${item.label || 'dato'}`}
                                            >
                                                <BoxIcon name={isCopied ? 'check' : 'copy'} color="currentColor" size={16} />
                                            </button>
                                        </Tooltip>
                                    )}

                                    {itemActions.map((act, aIdx) => {
                                        const isIconOnly = !act.label;
                                        const actionBtn = (
                                            <button
                                                type="button"
                                                className={`${styles.contactActionBtn} ${isIconOnly ? styles.iconOnly : ''} ${styles[act.tone || 'primary'] || styles.primary}`}
                                                onClick={act.onClick}
                                                disabled={act.disabled}
                                                aria-label={act.ariaLabel || act.tooltip || act.label || 'Acción'}
                                            >
                                                {act.icon && renderIcon(act.icon, isIconOnly ? 18 : 16)}
                                                {act.label && <span>{act.label}</span>}
                                            </button>
                                        );

                                        return act.tooltip ? (
                                            <Tooltip key={aIdx} text={act.tooltip} position="top" align="end">
                                                {actionBtn}
                                            </Tooltip>
                                        ) : (
                                            <React.Fragment key={aIdx}>{actionBtn}</React.Fragment>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        );
    };

    const renderLocationBody = (section) => {
        const validFields = Array.isArray(section?.fields) ? section.fields.filter(Boolean) : [];
        if (validFields.length === 0 && !section?.detailValue) return null;

        return (
            <>
                {validFields.length > 0 && (
                    <div
                        className={styles.locationFieldsGrid}
                        style={section.columns ? {
                            gridTemplateColumns: `repeat(${section.columns}, minmax(0, 1fr))`
                        } : undefined}
                    >
                        {validFields.map((field, idx) => (
                            <div
                                key={idx}
                                className={styles.locationFieldItem}
                                style={field.fullWidth ? { gridColumn: '1 / -1' } : undefined}
                            >
                                <span className={styles.fieldLabel}>{field.label}</span>
                                <span className={styles.locationFieldValue}>{field.value}</span>
                            </div>
                        ))}
                    </div>
                )}

                {section.detailValue && (
                    <div className={styles.detailBoxGroup}>
                        {section.detailLabel && (
                            <span className={styles.fieldLabel}>{section.detailLabel}</span>
                        )}
                        <div className={styles.softDetailBox}>
                            <span
                                className={`${styles.softDetailText} ${section.detailMuted ? styles.muted : ''}`}
                            >
                                {section.detailValue}
                            </span>
                            {section.detailIcon && (
                                <span className={styles.softDetailIcon}>
                                    {renderIcon(section.detailIcon, 17)}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </>
        );
    };

    const renderGroupsBody = (groups = []) => {
        const validGroups = Array.isArray(groups) ? groups.filter(Boolean) : [];
        if (validGroups.length === 0) return null;

        return (
            <div className={styles.permissionGroupsStack}>
                {validGroups.map((group, gIdx) => {
                    const groupItems = Array.isArray(group.items)
                        ? group.items.filter((item) => item && !item.hidden)
                        : [];
                    if (groupItems.length === 0) return null;

                    return (
                        <div key={gIdx} className={styles.permissionGroup}>
                            {group.title && <span className={styles.fieldLabel}>{group.title}</span>}
                            <div
                                className={styles.permissionChipsGrid}
                                style={group.columns ? {
                                    gridTemplateColumns: `repeat(${group.columns}, minmax(0, 1fr))`
                                } : undefined}
                            >
                                {groupItems.map((item, iIdx) => (
                                    <div
                                        key={iIdx}
                                        className={`${styles.permissionChip} ${item.active ? styles.active : styles.inactive}`}
                                    >
                                        <span className={styles.permissionChipLabel}>{item.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    const validExtraSections = Array.isArray(extraSections) ? extraSections.filter(Boolean) : [];

    const hasFooterActions = showActions && Boolean(
        primaryButtonLabel ||
        resolvedLeftIconActions.length > 0 ||
        resolvedIconActions.length > 0 ||
        resolvedSecondaryActions.length > 0
    );

    return (
        <ModalCentro
            isOpen={isOpen}
            onClose={onClose}
            title=""
            hideFooter={true}
            width={width}
            disableClose={disableClose}
            modalClassName={styles.personModalCard}
            contentStyle={{ padding: '26px 24px 24px 24px', gap: 0 }}
        >
            {/* Hero central: avatar circular + título + subtítulo + badge de estado */}
            <div className={styles.hero}>
                <div className={styles.avatarWrapper}>
                    <div className={`${styles.avatarBox} ${styles[resolvedAvatarDotType] || styles.success}`}>
                        {avatarText ? resolvedAvatarText : renderIcon(avatarIcon || 'user', 24)}
                    </div>
                    {showAvatarDot && (
                        <span className={`${styles.avatarStatusRing} ${styles[resolvedAvatarDotType] || styles.success}`} />
                    )}
                </div>

                {loading ? (
                    <>
                        <Skeleton width="180px" height="22px" />
                        <Skeleton width="100px" height="15px" style={{ marginTop: '6px' }} />
                    </>
                ) : (
                    <>
                        {(title || badgeObj?.label) && (
                            <div className={styles.titleRow}>
                                {title && <h2 className={styles.title}>{title}</h2>}
                                {badgeObj?.label && (
                                    <span className={`${styles.inlineBadge} ${styles[badgeObj.type || 'primary'] || styles.primary}`}>
                                        {badgeObj.label}
                                    </span>
                                )}
                            </div>
                        )}
                        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                        {statusText && (
                            <span className={`${styles.statusBadge} ${styles[statusType] || styles.success}`}>
                                {showStatusDot && <span className={styles.statusDot} />}
                                <span>{statusText}</span>
                            </span>
                        )}
                    </>
                )}
            </div>

            {/* Cuadrantes de métricas */}
            {showMetrics && validMetrics.length > 0 && (
                <div
                    className={styles.metricsGrid}
                    style={{
                        gridTemplateColumns: `repeat(${Math.min(validMetrics.length, 3)}, minmax(0, 1fr))`
                    }}
                >
                    {validMetrics.map((metric, idx) => {
                        const isClickable = !loading && typeof metric.onClick === 'function';

                        const renderMetricCard = (toggleMenu) => {
                            const handleCardClick = isClickable
                                ? (e) => {
                                    metric.onClick(e);
                                    if (typeof toggleMenu === 'function') {
                                        toggleMenu();
                                    }
                                }
                                : undefined;

                            return (
                                <div
                                    key={metric.dropdown && isClickable ? undefined : idx}
                                    className={`${styles.metricCard} ${isClickable ? styles.metricCardClickable : ''}`}
                                    onClick={handleCardClick}
                                    role={isClickable ? 'button' : undefined}
                                    tabIndex={isClickable ? 0 : undefined}
                                    onKeyDown={isClickable ? (e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleCardClick(e);
                                        }
                                    } : undefined}
                                >
                                    {metric.label && <span className={styles.metricLabel}>{metric.label}</span>}
                                    <div
                                        className={`${styles.metricValue} ${metric.mono ? styles.mono : ''} ${metric.valueTone ? (styles[metric.valueTone] || '') : ''}`}
                                    >
                                        {loading ? <Skeleton width="72px" height="20px" /> : <AutoFitMetricValue>{metric.value}</AutoFitMetricValue>}
                                    </div>
                                    {metric.caption && (
                                        <span
                                            className={`${styles.metricCaption} ${metric.captionTone ? (styles[metric.captionTone] || '') : styles.muted}`}
                                        >
                                            {metric.caption}
                                        </span>
                                    )}
                                </div>
                            );
                        };

                        if (isClickable && metric.dropdown) {
                            return (
                                <MenuDesplegable
                                    key={idx}
                                    fullWidth
                                    position="bottom"
                                    align="end"
                                    {...metric.dropdown}
                                    renderTrigger={({ onClick: toggleMenu }) => renderMetricCard(toggleMenu)}
                                />
                            );
                        }

                        return renderMetricCard();
                    })}
                </div>
            )}

            {/* Secciones informativas */}
            <div className={styles.sectionsStack}>
                {/* Bloque unificado de información (contacto + ubicación) */}
                {infoSection && (
                    <div className={styles.sectionCard}>
                        <div className={styles.sectionHeader}>
                            <div className={styles.sectionTitleGroup}>
                                {infoSection.icon && (
                                    <span className={styles.sectionTitleIcon}>
                                        {renderIcon(infoSection.icon, 16)}
                                    </span>
                                )}
                                <h3 className={styles.sectionTitle}>
                                    {infoSection.title || 'INFORMACIÓN'}
                                </h3>
                            </div>

                            {infoBadgeObj?.label && (
                                <span className={`${styles.sectionBadge} ${styles[infoBadgeObj.type || 'primary'] || styles.primary}`}>
                                    {infoBadgeObj.label}
                                </span>
                            )}

                            {infoSection.actionNode || (infoSection.actionLabel && infoSection.onAction && (
                                <Link
                                    text={infoSection.actionLabel}
                                    iconStart={infoSection.actionIconStart}
                                    iconEnd={infoSection.actionIconEnd !== undefined ? infoSection.actionIconEnd : 'right-arrow-alt'}
                                    onClick={infoSection.onAction}
                                    readOnly={infoSection.actionDisabled}
                                />
                            ))}
                        </div>

                        {renderContactItems(infoSection.items, 'info-contact')}

                        {((Array.isArray(infoSection.fields) && infoSection.fields.filter(Boolean).length > 0) || infoSection.detailValue) && (
                            <div className={Array.isArray(infoSection.items) && infoSection.items.filter(Boolean).length > 0 ? styles.combinedLocationBlock : undefined}>
                                {renderLocationBody(infoSection)}
                            </div>
                        )}
                    </div>
                )}

                {/* Bloque de contacto */}
                {contactSection && Array.isArray(contactSection.items) && contactSection.items.filter(Boolean).length > 0 && (
                    <div className={styles.sectionCard}>
                        <div className={styles.sectionHeader}>
                            <div className={styles.sectionTitleGroup}>
                                <h3 className={styles.sectionTitle}>
                                    {contactSection.title || 'DATOS DE CONTACTO'}
                                </h3>
                            </div>
                            {contactBadgeObj?.label && (
                                <span className={`${styles.sectionBadge} ${styles[contactBadgeObj.type || 'primary'] || styles.primary}`}>
                                    {contactBadgeObj.label}
                                </span>
                            )}
                        </div>

                        {renderContactItems(contactSection.items, 'contact')}
                    </div>
                )}

                {/* Bloque de ubicación */}
                {locationSection && (
                    <div className={styles.sectionCard}>
                        <div className={styles.sectionHeader}>
                            <div className={styles.sectionTitleGroup}>
                                {locationSection.icon && (
                                    <span className={styles.sectionTitleIcon}>
                                        {renderIcon(locationSection.icon, 16)}
                                    </span>
                                )}
                                <h3 className={styles.sectionTitle}>
                                    {locationSection.title || 'UBICACIÓN Y DESPACHO'}
                                </h3>
                            </div>

                            {locationSection.actionLabel && locationSection.onAction && (
                                <Link
                                    text={locationSection.actionLabel}
                                    iconStart={locationSection.actionIconStart}
                                    iconEnd={locationSection.actionIconEnd !== undefined ? locationSection.actionIconEnd : 'right-arrow-alt'}
                                    onClick={locationSection.onAction}
                                    readOnly={locationSection.actionDisabled}
                                />
                            )}
                        </div>

                        {renderLocationBody(locationSection)}
                    </div>
                )}

                {/* Secciones adicionales configurables */}
                {validExtraSections.map((section, sIdx) => {
                    const extraBadgeObj = resolveBadgeObj(section.badge);
                    return (
                        <div key={sIdx} className={styles.sectionCard}>
                            {(section.title || extraBadgeObj?.label || section.actionNode) && (
                                <div className={styles.sectionHeader}>
                                    <div className={styles.sectionTitleGroup}>
                                        {section.icon && (
                                            <span className={styles.sectionTitleIcon}>
                                                {renderIcon(section.icon, 16)}
                                            </span>
                                        )}
                                        {section.title && (
                                            <h3 className={styles.sectionTitle}>{section.title}</h3>
                                        )}
                                    </div>
                                    {extraBadgeObj?.label && (
                                        <span className={`${styles.sectionBadge} ${styles[extraBadgeObj.type || 'primary'] || styles.primary}`}>
                                            {extraBadgeObj.label}
                                        </span>
                                    )}
                                    {section.actionNode}
                                </div>
                            )}

                            {renderContactItems(section.items, `extra-${sIdx}`)}
                            {renderLocationBody(section)}
                            {renderGroupsBody(section.groups)}
                        </div>
                    );
                })}

                {/* Bloque de notas / observaciones */}
                {notesSection && (notesSection.text || notesSection.emptyText) && (
                    <div className={styles.sectionCard}>
                        <div className={styles.sectionHeader} style={{ marginBottom: '6px' }}>
                            <div className={styles.sectionTitleGroup}>
                                <h3 className={styles.sectionTitle}>
                                    {notesSection.title || 'NOTAS / OBSERVACIONES'}
                                </h3>
                            </div>
                        </div>
                        <p className={`${styles.notesText} ${!notesSection.text ? styles.empty : ''}`}>
                            {notesSection.text || notesSection.emptyText}
                        </p>
                    </div>
                )}

                {children}
            </div>

            {/* Botones de acción inferiores (consistente con ReceiptView) */}
            {hasFooterActions && (
                <div className={styles.actionsSection}>
                    {(primaryButtonLabel || resolvedLeftIconActions.length > 0 || resolvedIconActions.length > 0) && (
                        loading ? (
                            <Skeleton width="100%" height="40px" style={{ borderRadius: '5px' }} />
                        ) : (
                            <div className={styles.primaryRow}>
                                {resolvedLeftIconActions.map((action, index) =>
                                    renderIconAction(action, `left-${index}`, index === 0 ? 'start' : 'center')
                                )}
                                {primaryButtonLabel && (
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
                                {resolvedIconActions.map((action, index) => {
                                    const onlyMenuAction = !primaryButtonLabel
                                        && resolvedLeftIconActions.length === 0
                                        && resolvedIconActions.length === 1
                                        && Array.isArray(action.options);
                                    return renderIconAction(
                                        onlyMenuAction ? { ...action, fullWidth: true } : action,
                                        `right-${index}`,
                                        index === resolvedIconActions.length - 1 ? 'end' : 'center'
                                    );
                                })}
                            </div>
                        )
                    )}

                    {resolvedSecondaryActions.length > 0 && (
                        <div
                            className={styles.secondaryGrid}
                            style={{
                                gridTemplateColumns: `repeat(${Math.min(resolvedSecondaryActions.length, 2)}, minmax(0, 1fr))`
                            }}
                        >
                            {resolvedSecondaryActions.map((action, index) => (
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
    );
};

export default PersonView;
