import React, { useState, useRef, useCallback, useEffect } from 'react';
import useFormatNumber from '../../../../../hooks/useFormatNumber';
import useFormatNumberPrice from '../../../../../hooks/useFormatNumberPrice';
import useSessionCache from '../../../../../hooks/useSessionCache';
import ModalCentro from '../../../../../components/common/modals/ModalCentro';
import SelectCliente from '../../../../../components/common/fast/SelectCliente';
import SelectMetodoPago from '../../../../../components/common/fast/SelectMetodoPago';
import Input from '../../../../../components/common/inputs/Input';
import BotonIcon from '../../../../../components/common/botones/BotonIcon';
import InputFecha from '../../../../../components/common/inputs/InputFecha';
import { getFullTimestamp } from '../../../../../utils/dateUtils';
import movimientosAlmacenService from '../../../../../services/movimientosAlmacenService';
import pedidosAlmacenService from '../../../../../services/pedidosAlmacenService';
import clientService from '../../../../../services/clientService';
import SeleccionarUbicacionModal, { reverseGeocodeBolivia } from '../../../../principal/ruta-comercial/modals/SeleccionarUbicacionModal';
import { verifyLocationPermissionActive } from '../../../../../utils/locationPermission';
import { useToast } from '../../../../../context/ToastContext';
import { applyClienteDiscount } from './clienteDiscountHelper';

const formatLocationPoint = (loc) => {
  if (!loc) return null;
  if (typeof loc === 'object') {
    const x = loc.x ?? loc.lat;
    const y = loc.y ?? loc.lng;
    if (x === undefined || x === null || y === undefined || y === null) return null;
    const lat = Number(x);
    const lng = Number(y);
    if (Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) return null;
    return `(${lat},${lng})`;
  }
  const str = String(loc).trim();
  if (!str || str === 'null' || str === 'undefined') return null;
  const parts = str.replace(/[()]/g, '').split(',').map((p) => p.trim());
  if (parts.length !== 2 || parts[0] === '' || parts[1] === '') return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) return null;
  return `(${lat},${lng})`;
};

const AUTO_LOCATION_CACHE_TTL_MS = 60000;
let lastAutoLocationCache = null;

const getCurrentCoords = () =>
  new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocalización no soportada'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          (err) => reject(err),
          { enableHighAccuracy: false, timeout: 4000, maximumAge: 120000 }
        );
      },
      { enableHighAccuracy: true, timeout: 2000, maximumAge: 30000 }
    );
  });

const getCurrentLocationData = async () => {
  try {
    const coords = await getCurrentCoords();
    const roundedLat = Number(Number(coords?.lat).toFixed(6));
    const roundedLng = Number(Number(coords?.lng).toFixed(6));
    if (Number.isNaN(roundedLat) || Number.isNaN(roundedLng) || (roundedLat === 0 && roundedLng === 0)) {
      return null;
    }
    return {
      lat: roundedLat,
      lng: roundedLng,
      point: `(${roundedLat},${roundedLng})`,
    };
  } catch (_) {
    return null;
  }
};

const ConfirmacionVenta = ({ isOpen, onClose, totalBase, canasta, precioSeleccionado, vaciarCanasta, modoAgrupacion, cotizacionDefaults = null, onSuccess }) => {
  const { showSuccess, showDanger, showWarning } = useToast();
  const { formatPrice } = useFormatNumber();
  const { roundTo1Decimal } = useFormatNumberPrice();

  const { value: clientesListado, setValue: setClientesListado } = useSessionCache({
    key: 'clientesActivosListado',
    defaultValue: []
  });

  const [cliente, setCliente] = useState(null);
  const [metodoPago, setMetodoPago] = useState(null);
  const [descuento, setDescuento] = useState('');
  const [aumento, setAumento] = useState('');
  const [concepto, setConcepto] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [descriptionLocation, setDescriptionLocation] = useState('');
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [adelanto, setAdelanto] = useState('');
  const [esPorcentaje, setEsPorcentaje] = useState(false);
  const [fechaRegistro, setFechaRegistro] = useState('');
  const [errors, setErrors] = useState({});
  const clienteSelectionSeqRef = useRef(0);
  const locationSeqRef = useRef(0);
  const pendingLocationPromiseRef = useRef(null);
  const clientesListadoRef = useRef(clientesListado);
  clientesListadoRef.current = clientesListado;

  const findClientById = useCallback(async (clienteId, preloadedClient = null) => {
    let targetClient =
      preloadedClient ||
      (clientesListadoRef.current || []).find((c) => String(c.id) === String(clienteId));

    if (!targetClient) {
      try {
        const resClient = await clientService.getById(clienteId);
        if (resClient?.success && resClient.data) {
          targetClient = resClient.data;
        }
      } catch (_) {}
    }

    return targetClient || null;
  }, []);

  const resolveCurrentLocationNow = useCallback(async (seq, abortController) => {
    const { active: permisoUbicacionActivo } = await verifyLocationPermissionActive();
    if (locationSeqRef.current !== seq || !permisoUbicacionActivo) return null;

    const currentLocation = await getCurrentLocationData();
    if (locationSeqRef.current !== seq || !currentLocation) return null;

    // Asignar coordenadas inmediatamente sin esperar geocodificación inversa
    setUbicacion(currentLocation.point);

    let desc = '';
    try {
      desc = await reverseGeocodeBolivia(
        currentLocation.lat,
        currentLocation.lng,
        abortController.signal
      );
    } catch (err) {
      if (err?.name === 'AbortError') return null;
      desc = 'Ubicación registrada, Bolivia, Bolivia';
    }

    if (locationSeqRef.current !== seq) return null;

    const finalDesc = desc || 'Ubicación registrada, Bolivia, Bolivia';
    lastAutoLocationCache = {
      ...currentLocation,
      description: finalDesc,
      timestamp: Date.now(),
    };
    setDescriptionLocation(finalDesc);

    return {
      point: currentLocation.point,
      description: finalDesc,
    };
  }, []);

  const populateLocationForClient = useCallback(async (clienteId, preloadedClient = null) => {
    const seq = ++locationSeqRef.current;
    pendingLocationPromiseRef.current = null;
    setErrors((prev) => ({ ...prev, ubicacion: false }));

    if (clienteId) {
      const targetClient = await findClientById(clienteId, preloadedClient);
      if (locationSeqRef.current !== seq) return null;

      const existingPoint = formatLocationPoint(targetClient?.location);
      if (existingPoint) {
        const existingDesc = targetClient?.description_location || '';
        setUbicacion(existingPoint);
        setDescriptionLocation(existingDesc);
        return { point: existingPoint, description: existingDesc };
      }
    }

    if (
      lastAutoLocationCache &&
      Date.now() - lastAutoLocationCache.timestamp < AUTO_LOCATION_CACHE_TTL_MS
    ) {
      setUbicacion(lastAutoLocationCache.point);
      setDescriptionLocation(lastAutoLocationCache.description || '');
      return {
        point: lastAutoLocationCache.point,
        description: lastAutoLocationCache.description || '',
      };
    }

    setUbicacion('');
    setDescriptionLocation('');

    const abortController = new AbortController();

    const task = (async () => {
      try {
        return await resolveCurrentLocationNow(seq, abortController);
      } finally {
        abortController.abort();
        if (locationSeqRef.current === seq) {
          pendingLocationPromiseRef.current = null;
        }
      }
    })();

    pendingLocationPromiseRef.current = task;
    return task;
  }, [findClientById, resolveCurrentLocationNow]);

  const hasInitializedDraftRef = useRef(false);
  const prevDefaultsRef = useRef(cotizacionDefaults);

  const resetDraft = useCallback(() => {
    locationSeqRef.current += 1;
    pendingLocationPromiseRef.current = null;
    hasInitializedDraftRef.current = false;
    setCliente(null);
    setMetodoPago(null);
    setDescuento('');
    setAumento('');
    setConcepto('');
    setUbicacion('');
    setDescriptionLocation('');
    setAdelanto('');
    setEsPorcentaje(false);
    setFechaRegistro('');
    setErrors({});
    setIsSubmitting(false);
    setIsMapModalOpen(false);
  }, []);

  useEffect(() => {
    if (prevDefaultsRef.current !== cotizacionDefaults) {
      prevDefaultsRef.current = cotizacionDefaults;
      hasInitializedDraftRef.current = false;
    }
  }, [cotizacionDefaults]);

  useEffect(() => {
    if (!canasta || canasta.length === 0) {
      resetDraft();
    }
  }, [canasta, resetDraft]);

  useEffect(() => {
    if (!isOpen) {
      setIsMapModalOpen(false);
      return;
    }

    setErrors({});
    setIsSubmitting(false);

    if (hasInitializedDraftRef.current) {
      return;
    }

    hasInitializedDraftRef.current = true;
    const initialClienteId = cotizacionDefaults?.cliente_id || null;

    if (cotizacionDefaults) {
      setCliente(initialClienteId);
      setMetodoPago(cotizacionDefaults.metodo_pago?.toLowerCase() || null);
      setDescuento(cotizacionDefaults.descuento ? String(cotizacionDefaults.descuento) : '');
      setAumento(cotizacionDefaults.aumento ? String(cotizacionDefaults.aumento) : '');
      setEsPorcentaje(!!cotizacionDefaults.porcentaje);
      setConcepto(cotizacionDefaults.concepto || '');
    } else {
      setCliente(null);
      setMetodoPago(null);
      setDescuento('');
      setAumento('');
      setEsPorcentaje(false);
      setConcepto('');
    }

    setAdelanto('');

    const d = new Date();
    const defaultFecha = cotizacionDefaults?.fecha ? cotizacionDefaults.fecha.split('T')[0] : '';
    setFechaRegistro(defaultFecha || (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')));

    populateLocationForClient(initialClienteId);
  }, [isOpen, cotizacionDefaults, populateLocationForClient]);

  const descVal = Number(descuento) || 0;
  const aumVal = Number(aumento) || 0;

  let totalCalculado = Number(totalBase) || 0;
  if (esPorcentaje) {
    totalCalculado = totalCalculado - (totalCalculado * (descVal / 100)) + (totalCalculado * (aumVal / 100));
  } else {
    totalCalculado = totalCalculado - descVal + aumVal;
  }
  const totalFinal = roundTo1Decimal(totalCalculado);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const getProductPrice = (producto, priceTypeId) => {
    if (!priceTypeId || !producto.price_product) return 0;
    const priceObj = producto.price_product.find(p => p.prices_types?.id === priceTypeId || p.prices_types_id === priceTypeId);
    return priceObj ? Number(priceObj.valor) : 0;
  };

  // Si hay cliente seleccionado y no tiene ubicación registrada, guarda en el cliente la ubicación usada en la venta;
  // si el cliente ya tiene ubicación, la nueva ubicación elegida aplica únicamente al movimiento.
  const syncClientLocationIfNeeded = async (clienteId, selectedPoint, selectedDescription) => {
    try {
      const targetClient = await findClientById(clienteId);

      if (!targetClient) {
        return {
          ok: false,
          message: 'No se pudo verificar la ubicación del cliente seleccionado.',
        };
      }

      const existingPoint = formatLocationPoint(targetClient.location);
      if (existingPoint) {
        return { ok: true };
      }

      const descriptionToSave = selectedDescription || 'Ubicación registrada, Bolivia, Bolivia';
      const updateRes = await clientService.updateLocation(
        clienteId,
        selectedPoint,
        descriptionToSave
      );

      if (!updateRes?.success) {
        return {
          ok: false,
          message: 'No se pudo registrar la ubicación del cliente seleccionado.',
        };
      }

      const savedLocation = updateRes.data?.location ?? selectedPoint;
      const savedDesc = updateRes.data?.description_location ?? descriptionToSave;
      setClientesListado((prev) =>
        (prev || []).map((c) =>
          String(c.id) === String(clienteId)
            ? {
                ...c,
                location: savedLocation,
                description_location: savedDesc,
              }
            : c
        )
      );

      return { ok: true };
    } catch (_) {
      return {
        ok: false,
        message: 'No se pudo registrar la ubicación del cliente seleccionado.',
      };
    }
  };

  const handleConfirm = async () => {
    const newErrors = {};
    if (!fechaRegistro) newErrors.fechaRegistro = true;
    if (!metodoPago) newErrors.metodoPago = true;
    if (metodoPago === 'credito' && !cliente) newErrors.cliente = true;

    let ubicacionFinal = formatLocationPoint(ubicacion);
    let descriptionFinal = descriptionLocation;

    if (metodoPago === 'credito') {
      const adelantoNum = Number(adelanto) || 0;
      if (adelantoNum > totalFinal) {
        newErrors.adelanto = { message: 'El adelanto no puede ser mayor al total final.', type: 'error' };
      } else if (adelantoNum > 0 && adelantoNum === totalFinal) {
        newErrors.adelanto = { message: 'Si adelanta el total, por favor seleccione otro metodo de pago.', type: 'warning' };
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      if (!ubicacionFinal) {
        const resolved = pendingLocationPromiseRef.current
          ? await pendingLocationPromiseRef.current
          : await populateLocationForClient(cliente);

        if (!resolved?.point) {
          setErrors((prev) => ({ ...prev, ubicacion: true }));
          showDanger(
            'Error de ubicación',
            'No se pudo obtener tu ubicación. Selecciónala en el mapa o activa el permiso de ubicación desde tu Perfil.',
            5000,
            false
          );
          return;
        }

        ubicacionFinal = resolved.point;
        descriptionFinal = resolved.description || '';
      } else if (pendingLocationPromiseRef.current && cliente) {
        const resolved = await pendingLocationPromiseRef.current;
        if (resolved?.description) {
          descriptionFinal = resolved.description;
        }
      }

      if (cliente) {
        const clientLocationResult = await syncClientLocationIfNeeded(
          cliente,
          ubicacionFinal,
          descriptionFinal
        );
        if (!clientLocationResult.ok) {
          showDanger(
            'Error de ubicación',
            clientLocationResult.message || 'No se pudo registrar la ubicación del cliente seleccionado.',
            5000,
            false
          );
          return;
        }
      }

      const ventaLocationPoint = ubicacionFinal;

      const payload = {
        type: 'salida',
        cliente_id: cliente || null,
        metodo_pago: metodoPago.toUpperCase(),
        descuento: descVal,
        aumento: aumVal,
        porcentaje: esPorcentaje,
        concepto: concepto || null,
        adelanto: metodoPago === 'credito' ? (Number(adelanto) || 0) : 0,
        total_final: totalFinal,
        total: totalFinal,
        precio_id: precioSeleccionado,
        agrupado: modoAgrupacion === 'grupo',
        fecha: getFullTimestamp(fechaRegistro),
        ubicacion: ventaLocationPoint,
        productos: canasta.map(p => {
          const esPorGrupo = modoAgrupacion === 'grupo' && p.grup && Number(p.grup) > 0;
          const cantidadEnUnidades = esPorGrupo
            ? Number(p.cantidad) * Number(p.grup)
            : Number(p.cantidad);

          const precioBase = getProductPrice(p, precioSeleccionado);
          
          const precioGrupo = esPorGrupo ? precioBase * Number(p.grup) : precioBase;
          const precioMostrado = precioGrupo; // Ya no redondeamos aquí para que guarde el unitario intacto
          const precioCanasta = (p.precioCustom !== undefined && p.precioCustom !== '') ? Number(p.precioCustom) : precioMostrado;
          
          const precioUnitarioFinal = esPorGrupo ? (precioCanasta / Number(p.grup)) : precioCanasta;

          return {
            id: p.id,
            cantidad: cantidadEnUnidades,
            precio: precioUnitarioFinal
          };
        })
      };

      console.log('Payload de venta frontend:', payload);
      const result = await movimientosAlmacenService.create(payload);

      if (!result.success) {
        console.error('Error desde backend:', result);
        showDanger(null, result.message || 'Error al registrar la venta');
        return;
      }

      // Si es una entrega de pedido, actualizar el estado del pedido
      if (window.location.pathname.includes('/almacen/salidas/pedido')) {
        const rawPedido = sessionStorage.getItem('pedidoParaEntregar');
        if (rawPedido) {
          const pedidoData = JSON.parse(rawPedido);
          if (pedidoData.pedido_id && result.data?.id) {
            await pedidosAlmacenService.updateEstado(pedidoData.pedido_id, 'Entregado', result.data.id);
          }
        }
      }

      showSuccess(null, 'Venta registrada con éxito');
      if (vaciarCanasta) vaciarCanasta();
      if (onSuccess) onSuccess(result.data, payload.productos);

      resetDraft();
      onClose();
    } catch (error) {
      showDanger(null, 'Revisa tu conexión a internet');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  return (
    <>
      <ModalCentro
        isOpen={isOpen}
        onClose={handleClose}
        title="Confirmar Venta"
        confirmText="Realizar Venta"
        onConfirm={handleConfirm}
        loading={isSubmitting}
        disableClose={isSubmitting}
        contentStyle={{ paddingBlock: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: isSubmitting ? 'none' : 'auto', opacity: isSubmitting ? 0.7 : 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <InputFecha
                label="Fecha de registro"
                value={fechaRegistro}
                onChange={(val) => {
                  setFechaRegistro(val);
                  setErrors(prev => ({ ...prev, fechaRegistro: false }));
                }}
                required={true}
                error={errors.fechaRegistro}
                onClearError={() => setErrors(prev => ({ ...prev, fechaRegistro: false }))}
              />
            </div>
            <BotonIcon
              iconName="map"
              className={errors.ubicacion ? 'btn-error' : ubicacion ? 'btn-primary' : 'btn-input'}
              onClick={() => {
                setErrors((prev) => ({ ...prev, ubicacion: false }));
                setIsMapModalOpen(true);
              }}
              disabled={isSubmitting}
            />
          </div>
          <SelectCliente
            value={cliente}
            onChange={(val, selectedClient) => {
              setCliente(val);
              setErrors(prev => ({ ...prev, cliente: false }));
              const seq = ++clienteSelectionSeqRef.current;
              applyClienteDiscount({
                clienteId: val,
                selectedClient,
                setDescuento,
                setEsPorcentaje,
                isStale: () => clienteSelectionSeqRef.current !== seq
              });
              populateLocationForClient(val, selectedClient);
            }}
            required={metodoPago === 'credito'}
            error={errors.cliente}
            fetchTrigger={isOpen}
          />
          <SelectMetodoPago
            value={metodoPago}
            onChange={(val) => {
              setMetodoPago(val);
              setErrors(prev => ({
                ...prev,
                metodoPago: false,
                ...(val !== 'credito' && { cliente: false })
              }));
            }}
            required={true}
            error={errors.metodoPago}
          />

          {metodoPago === 'credito' && (
            <Input
              label="Adelanto (Bs.)"
              tipo="number"
              value={adelanto}
              onChange={(e) => {
                setAdelanto(e.target.value);
                setErrors((prev) => ({ ...prev, adelanto: null }));
              }}
              placeholder="0"
              error={errors.adelanto ? errors.adelanto.message : false}
              errorType={errors.adelanto ? errors.adelanto.type : 'error'}
            />
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Descuento"
                tipo="number"
                value={descuento}
                onChange={(e) => setDescuento(e.target.value)}
                placeholder="0"
                suffix={esPorcentaje ? '%' : 'Bs'}
                onSuffixClick={() => setEsPorcentaje((prev) => !prev)}
              />
            </div>
            <div style={{ flex: 1 }}>
              <Input
                label="Aumento"
                tipo="number"
                value={aumento}
                onChange={(e) => setAumento(e.target.value)}
                placeholder="0"
                suffix={esPorcentaje ? '%' : 'Bs'}
                onSuffixClick={() => setEsPorcentaje((prev) => !prev)}
              />
            </div>
          </div>
          <Input
            label="Concepto"
            tipo="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Detalle de la venta..."
          />

          <div style={{
            paddingTop: '15px',
            borderTop: '1px dashed var(--quaternary-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span style={{ fontSize: '14px', color: 'var(--secondary-color)' }}>Total Final:</span>
            <span style={{ fontSize: '17px', fontWeight: 'bold', color: 'var(--secondary-color)' }}>
              Bs. {formatPrice(totalFinal)}
            </span>
          </div>
        </div>
      </ModalCentro>

      <SeleccionarUbicacionModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        initialLocation={ubicacion}
        initialDescription={descriptionLocation}
        onSelectLocation={({ location, description_location }) => {
          locationSeqRef.current += 1;
          pendingLocationPromiseRef.current = null;
          setUbicacion(formatLocationPoint(location) || '');
          setDescriptionLocation(description_location || '');
          setErrors((prev) => ({ ...prev, ubicacion: false }));
        }}
      />
    </>
  );
};

export default ConfirmacionVenta;