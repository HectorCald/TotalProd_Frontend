import React, { useState } from 'react';
import styles from './Accordion.module.css';
import { BoxIcon } from 'boxicons-react';
import useCollapseHeight from '../../../hooks/useCollapseHeight';

const Accordion = ({
    title,
    children,
    defaultOpen = false,
    isOpen: controlledIsOpen,
    onToggle,
    variant = 'default',
    icon,
    className = ''
}) => {
    const [internalOpen, setInternalOpen] = useState(defaultOpen);
    const isControlled = controlledIsOpen !== undefined;
    const isOpen = isControlled ? controlledIsOpen : internalOpen;
    const { collapseRef, onCollapseTransitionEnd } = useCollapseHeight(isOpen);

    const toggleAccordion = () => {
        const nextOpen = !isOpen;
        if (!isControlled) {
            setInternalOpen(nextOpen);
        }
        if (onToggle) {
            onToggle(nextOpen);
        }
    };

    const isReceipt = variant === 'receipt';
    const isInput = variant === 'input';

    return (
        <div className={`${styles.accordion} ${isReceipt ? styles.receiptAccordion : ''} ${isInput ? styles.inputAccordion : ''} ${className}`}>
            <div className={`${styles.header} ${isReceipt ? styles.receiptHeader : ''} ${isInput ? styles.inputHeader : ''} ${isInput && isOpen ? styles.inputHeaderOpen : ''}`} onClick={toggleAccordion}>
                <div className={styles.titleRow}>
                    {icon && (
                        <span className={styles.titleIcon}>
                            <BoxIcon name={icon} color="currentColor" size={isReceipt ? 16 : 'sm'} />
                        </span>
                    )}
                    <h3 className={`${styles.title} ${isReceipt ? styles.receiptTitle : ''} ${isInput ? styles.inputTitle : ''}`}>{title}</h3>
                </div>
                <div className={`${styles.iconContainer} ${isOpen ? styles.open : ''}`}>
                    <BoxIcon name="chevron-down" color={isReceipt ? '#64748b' : isInput ? 'var(--secondary-color)' : '#666'} size={isReceipt ? 17 : isInput ? 18 : 'sm'} />
                </div>
            </div>
            <div
                ref={collapseRef}
                className={`${styles.content} ${isOpen ? styles.open : ''}`}
                onTransitionEnd={onCollapseTransitionEnd}
                aria-hidden={!isOpen}
            >
                <div className={styles.innerContent}>
                    <div className={`${styles.paddingWrapper} ${isReceipt ? styles.receiptPaddingWrapper : ''} ${isInput ? styles.inputPaddingWrapper : ''}`}>
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Accordion;
