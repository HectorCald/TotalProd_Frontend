import { useLayoutEffect, useRef, useCallback } from 'react';

const COLLAPSE_FALLBACK_MS = 260;

/**
 * Controla la altura (0px <-> scrollHeight <-> auto) de un contenedor colapsable
 * sin recalcular tracks de CSS Grid en cada frame.
 */
const useCollapseHeight = (isOpen, durationMs = COLLAPSE_FALLBACK_MS) => {
    const ref = useRef(null);
    const isFirstRender = useRef(true);
    const isOpenRef = useRef(isOpen);
    const timerRef = useRef(null);

    isOpenRef.current = isOpen;

    const clearPendingTimer = useCallback(() => {
        if (timerRef.current !== null) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const finalizeState = useCallback((el, open) => {
        if (!el) return;
        el.style.height = open ? 'auto' : '0px';
        el.style.visibility = open ? 'visible' : 'hidden';
    }, []);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;

        clearPendingTimer();

        if (isFirstRender.current) {
            isFirstRender.current = false;
            finalizeState(el, isOpen);
            return;
        }

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (prefersReducedMotion) {
            finalizeState(el, isOpen);
            return;
        }

        if (isOpen) {
            const currentHeight = el.offsetHeight;
            el.style.visibility = 'visible';
            el.style.height = 'auto';
            const targetHeight = el.offsetHeight;

            if (currentHeight === targetHeight) {
                finalizeState(el, true);
                return;
            }

            el.style.height = `${currentHeight}px`;
            void el.offsetHeight;
            el.style.height = `${targetHeight}px`;
        } else {
            const currentHeight = el.offsetHeight;
            if (currentHeight === 0) {
                finalizeState(el, false);
                return;
            }

            el.style.height = `${currentHeight}px`;
            void el.offsetHeight;
            el.style.height = '0px';
        }

        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            finalizeState(ref.current, isOpenRef.current);
        }, durationMs);

        return clearPendingTimer;
    }, [isOpen, durationMs, clearPendingTimer, finalizeState]);

    const handleTransitionEnd = useCallback((e) => {
        if (e.target !== ref.current || e.propertyName !== 'height') return;
        clearPendingTimer();
        finalizeState(ref.current, isOpenRef.current);
    }, [clearPendingTimer, finalizeState]);

    return {
        collapseRef: ref,
        onCollapseTransitionEnd: handleTransitionEnd
    };
};

export default useCollapseHeight;
