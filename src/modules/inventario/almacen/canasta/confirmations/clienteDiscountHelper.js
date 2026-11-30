import clientService from '../../../../../services/clientService';

const formatFeeValue = (rawFee) => {
  const num = parseFloat(rawFee);
  if (isNaN(num) || !isFinite(num) || num < 0) return '0';
  const clamped = Math.min(100, num);
  return String(Math.round(clamped * 100) / 100);
};

/**
 * Al seleccionar un cliente, autocompleta el campo de descuento con su fee
 * y activa el checkbox de porcentaje. Si se limpia el cliente, reinicia el descuento.
 */
export const applyClienteDiscount = async ({
  clienteId,
  selectedClient,
  setDescuento,
  setEsPorcentaje,
  isStale
}) => {
  if (!clienteId) {
    return;
  }

  let clientData = selectedClient;
  const hasFee = clientData && (clientData.fee !== undefined || clientData.Fee !== undefined);

  if (!hasFee) {
    try {
      const res = await clientService.getById(clienteId);
      if (isStale?.()) return;
      if (res?.success && res.data) {
        clientData = res.data;
      }
    } catch {
      if (isStale?.()) return;
    }
  }

  const rawFee = clientData?.fee ?? clientData?.Fee ?? 0;
  const parsedFee = parseFloat(rawFee);
  if (isNaN(parsedFee) || !isFinite(parsedFee) || parsedFee <= 0) {
    return;
  }

  setDescuento(formatFeeValue(parsedFee));
  setEsPorcentaje(true);
};
