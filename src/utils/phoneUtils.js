/**
 * Normaliza y valida un número telefónico para mostrarlo formateado y abrir WhatsApp.
 * Asume código de país Bolivia (+591) cuando no incluye prefijo internacional.
 */
export const normalizeWhatsAppPhone = (rawPhone, emptyLabel = 'El registro no tiene un número de teléfono registrado.') => {
    if (!rawPhone || !String(rawPhone).trim()) {
        return {
            valid: false,
            display: '',
            waNumber: '',
            reason: emptyLabel
        };
    }

    const raw = String(rawPhone).trim();
    if (/[^0-9+\s\-().]/.test(raw)) {
        return {
            valid: false,
            display: raw,
            waNumber: '',
            reason: 'El número de teléfono contiene caracteres inválidos y no cumple con el formato para WhatsApp.'
        };
    }

    let compact = raw.replace(/[\s\-().]/g, '');
    if (compact.startsWith('00')) {
        compact = `+${compact.slice(2)}`;
    }

    if (compact.indexOf('+', 1) !== -1) {
        return {
            valid: false,
            display: raw,
            waNumber: '',
            reason: 'El número de teléfono no cumple con el formato válido para WhatsApp.'
        };
    }

    const digits = compact.replace(/\D/g, '');

    if (compact.startsWith('+')) {
        if (digits.startsWith('591')) {
            const local = digits.slice(3);
            if (/^[67]\d{7}$/.test(local)) {
                return {
                    valid: true,
                    display: `+591 ${local}`,
                    waNumber: digits,
                    reason: ''
                };
            }
            return {
                valid: false,
                display: raw,
                waNumber: '',
                reason: 'El número de Bolivia debe tener 8 dígitos válidos después de +591 (iniciando en 6 o 7).'
            };
        }

        if (/^[1-9]\d{7,14}$/.test(digits)) {
            return {
                valid: true,
                display: `+${digits}`,
                waNumber: digits,
                reason: ''
            };
        }

        return {
            valid: false,
            display: raw,
            waNumber: '',
            reason: 'El número de teléfono no cumple con el formato internacional válido.'
        };
    }

    // Sin prefijo '+': se asume número de Bolivia (+591)
    if (/^591[67]\d{7}$/.test(digits)) {
        const local = digits.slice(3);
        return {
            valid: true,
            display: `+591 ${local}`,
            waNumber: digits,
            reason: ''
        };
    }

    if (/^[67]\d{7}$/.test(digits)) {
        return {
            valid: true,
            display: `+591 ${digits}`,
            waNumber: `591${digits}`,
            reason: ''
        };
    }

    return {
        valid: false,
        display: raw,
        waNumber: '',
        reason: 'El número de teléfono no cumple con el formato válido de Bolivia (8 dígitos iniciando en 6 o 7).'
    };
};
