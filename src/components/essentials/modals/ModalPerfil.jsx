import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import ModalLateral from '../../common/modals/ModalLateral';
import Input from '../../common/inputs/Input';
import InputSwitch from '../../common/inputs/InputSwitch';

import UserService from '../../../services/userService';
import ColumnInfo from '../../common/outputs/ColumnInfo';
import Link from '../../common/outputs/Link';
import Boton from '../../common/botones/Boton';
import Accordion from '../../common/widgets/Accordion';
import { UPDATE_INFO } from '../../update/constants/updateInfo';
import ModalInformacion from './ModalInformacion';
import inputStyles from '../../common/inputs/Input.module.css';
import { useUser } from '../../../context/UserContext';
import { useEmployee } from '../../../context/EmployeeContext';
import { useToast } from '../../../context/ToastContext';
import {
  verifyLocationPermissionActive,
  setLocationManuallyDisabled,
  queryBrowserGeolocationState,
  markBrowserLocationGranted,
} from '../../../utils/locationPermission';

const ModalPerfil = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user: userInfo, empresa: userEmpresa, setUserFromService, setEmpresa } = useUser();
  const { employee: employeeInfo, sucursalSeleccionada } = useEmployee();
  const { showDanger } = useToast();

  const [isVersionDetailsOpen, setIsVersionDetailsOpen] = useState(false);
  const [ubicacionActiva, setUbicacionActiva] = useState(false);
  const [browserPermState, setBrowserPermState] = useState('prompt');
  const [isRequestingLocation, setIsRequestingLocation] = useState(false);

  const token = localStorage.getItem('token');
  const isEmployeeSession = (() => {
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        const decoded = JSON.parse(jsonPayload);
        return decoded.type === 'employee';
      } catch (error) {
        return false;
      }
    }
    return false;
  })();

  const empresaLogo =
    sucursalSeleccionada?.empresas?.logo_tipo ||
    sucursalSeleccionada?.empresas?.logo ||
    employeeInfo?.sucursal?.empresas?.logo_tipo ||
    employeeInfo?.sucursal?.empresas?.logo ||
    employeeInfo?.empresa?.logo_tipo ||
    employeeInfo?.empresa?.logo ||
    employeeInfo?.logo_tipo ||
    userEmpresa?.logo_tipo;

  const [fetchedEmpresaLogo, setFetchedEmpresaLogo] = useState(null);

  useEffect(() => {
    if (isEmployeeSession && !empresaLogo && !fetchedEmpresaLogo) {
      const empresaId =
        sucursalSeleccionada?.empresas?.id ||
        sucursalSeleccionada?.empresa_id ||
        employeeInfo?.sucursal?.empresas?.id ||
        employeeInfo?.empresa_id ||
        localStorage.getItem('empresa_id');
      if (empresaId) {
        import('../../../services/empresaService').then(({ default: service }) => {
          service.getImage(empresaId).then(res => {
            if (res?.success) {
              const url = res.data?.imagen_url || res.data?.secure_url || res.data?.url || res.data?.image_url;
              if (url) setFetchedEmpresaLogo(url);
            }
          }).catch(() => {});
        });
      }
    }
  }, [isEmployeeSession, empresaLogo, fetchedEmpresaLogo, sucursalSeleccionada, employeeInfo]);

  const displayImage = isEmployeeSession
    ? (empresaLogo || fetchedEmpresaLogo)
    : (userInfo?.logo_tipo || userEmpresa?.logo_tipo);

  const [previewLogo, setPreviewLogo] = useState(null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  
  const currentLogo = previewLogo || (logoRemoved ? null : displayImage);
  const currentVersion = window.__current_sw_version || localStorage.getItem('sw_version') || UPDATE_INFO.version;

  const cargoName = typeof employeeInfo?.cargo === 'object' ? (employeeInfo?.cargo?.name || employeeInfo?.cargo?.nombre || '') : (employeeInfo?.cargo || '');
  const sucursalName = employeeInfo?.sucursal?.name || sucursalSeleccionada?.name || '';

  const [loading, setLoading] = useState(false);

  // Estados para el usuario propietario
  const [userFirstName, setUserFirstName] = useState(userInfo?.firstName || userInfo?.first_name || '');
  const [userLastName, setUserLastName] = useState(userInfo?.lastName || userInfo?.last_name || '');
  const [userPhone, setUserPhone] = useState(userInfo?.phone || '');
  const [userEmail, setUserEmail] = useState(userInfo?.email || '');

  const [empresaName, setEmpresaName] = useState(userEmpresa?.name || '');
  const [empresaDesc, setEmpresaDesc] = useState(userEmpresa?.description || '');
  const [empresaCodigo, setEmpresaCodigo] = useState(userEmpresa?.codigo || '');

  const initialValues = useMemo(() => ({
    userFirstName: userInfo?.firstName || userInfo?.first_name || '',
    userLastName: userInfo?.lastName || userInfo?.last_name || '',
    userPhone: userInfo?.phone || '',
    userEmail: userInfo?.email || '',
    empresaName: userEmpresa?.name || '',
    empresaDesc: userEmpresa?.description || '',
    empresaCodigo: userEmpresa?.codigo || '',
    previewLogo: null
  }), [userInfo, userEmpresa]);

  const hasChanges = 
    userFirstName !== initialValues.userFirstName ||
    userLastName !== initialValues.userLastName ||
    userPhone !== initialValues.userPhone ||
    userEmail !== initialValues.userEmail ||
    empresaName !== initialValues.empresaName ||
    empresaDesc !== initialValues.empresaDesc ||
    empresaCodigo !== initialValues.empresaCodigo ||
    previewLogo !== initialValues.previewLogo ||
    logoRemoved;

  const [fieldErrors, setFieldErrors] = useState({
    userFirstName: false,
    userLastName: false,
    userEmail: false,
    empresaName: false,
    empresaCodigo: false
  });

  const fileInputRef = useRef(null);


  // Superior inmediato del empleado (obtenido una sola vez junto a toda la información del empleado)
  const superiorInmediatoNombre = useMemo(() => {
    if (employeeInfo?.reporta_a && employeeInfo.reporta_a !== 'No asignado') {
      return employeeInfo.reporta_a;
    }
    if (employeeInfo?.superior_inmediato && employeeInfo.superior_inmediato !== 'No asignado') {
      return employeeInfo.superior_inmediato;
    }
    const organigrama =
      employeeInfo?.sucursal?.empresas?.organigrama ||
      sucursalSeleccionada?.empresas?.organigrama ||
      employeeInfo?.empresa?.organigrama ||
      userEmpresa?.organigrama;

    if (!organigrama || !employeeInfo?.id) return 'No asignado';

    let rawTree = [];
    try {
      rawTree = Array.isArray(organigrama)
        ? organigrama
        : typeof organigrama === 'string'
        ? JSON.parse(organigrama)
        : [organigrama];
    } catch (e) {
      return 'No asignado';
    }

    const findSuperior = (nodes, targetId) => {
      if (!nodes || !Array.isArray(nodes)) return null;

      for (const node of nodes) {
        if (node.children && Array.isArray(node.children)) {
          const hasTargetChild = node.children.some((child) => {
            const childId = child.person?.id || child.person_id;
            return childId && String(childId) === String(targetId);
          });

          if (hasTargetChild) {
            if (node.is_admin || String(node.person_id).startsWith('admin-')) {
              return node.person_name || 'Administrador / Propietario';
            }

            return node.person?.nombre_completo || node.person_name || 'Sin nombre';
          }

          const nested = findSuperior(node.children, targetId);
          if (nested) return nested;
        }
      }

      return null;
    };

    return findSuperior(rawTree, employeeInfo.id) || 'No asignado';
  }, [employeeInfo?.reporta_a, employeeInfo?.superior_inmediato, employeeInfo?.sucursal, sucursalSeleccionada, employeeInfo?.empresa, userEmpresa, employeeInfo?.id]);

  const handleConfirm = async () => {
    if (isEmployeeSession) {
      onClose();
      return;
    }

    let hasErrors = false;
    const newErrors = {
      userFirstName: false,
      userLastName: false,
      userEmail: false,
      empresaName: false,
      empresaCodigo: false
    };

    if (!String(userFirstName || '').trim()) { newErrors.userFirstName = true; hasErrors = true; }
    if (!String(userLastName || '').trim()) { newErrors.userLastName = true; hasErrors = true; }
    if (!String(userEmail || '').trim()) { newErrors.userEmail = true; hasErrors = true; }
    if (!String(empresaName || '').trim()) { newErrors.empresaName = true; hasErrors = true; }

    if (hasErrors) {
      setFieldErrors(newErrors);
      return;
    }

    const payload = {
      userId: userInfo?.id,
      empresaId: userEmpresa?.id,
      userData: {
        first_name: userFirstName,
        last_name: userLastName,
        phone: userPhone,
        email: userEmail
      },
      empresaData: {
        name: empresaName,
        description: empresaDesc,
        codigo: empresaCodigo || null
      }
    };

    // Si hay logo nuevo, convertir a base64 real
    if (previewLogo && previewLogo !== initialValues.previewLogo) {
      payload.logoBase64 = previewLogo;
    }
    if (logoRemoved) {
      payload.removeLogo = true;
    }

    setLoading(true);
    try {
      const res = await UserService.updateConfig(payload);
      setLoading(false);
      if (res.success) {
        if (res.data?.user) {
          setUserFromService(res.data.user);
          if (res.data.user.empresa) {
            setEmpresa(res.data.user.empresa);
          }
        }
        onClose();
      } else {
        showDanger(null, res.message || 'Error al actualizar');
      }
    } catch (error) {
      setLoading(false);
      showDanger(null, 'Error inesperado');
    }
  };

  const syncPermissionFromBrowser = useCallback(async () => {
    const { active, browserState } = await verifyLocationPermissionActive();
    setUbicacionActiva(active);
    setBrowserPermState(browserState);
  }, []);

  // Cada vez que se abre el modal de Perfil, verificar directamente desde el navegador el permiso actual
  useEffect(() => {
    if (!isOpen) return undefined;

    let isMounted = true;
    let permissionStatusObj = null;

    const handlePermChange = () => {
      if (isMounted) {
        syncPermissionFromBrowser();
      }
    };

    syncPermissionFromBrowser();

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (!isMounted) return;
          permissionStatusObj = status;
          status.onchange = handlePermChange;
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
      if (permissionStatusObj) {
        permissionStatusObj.onchange = null;
      }
    };
  }, [isOpen, syncPermissionFromBrowser]);

  const handleToggleUbicacion = (nextChecked) => {
    if (isRequestingLocation) return;

    // Desactivar desde el switch
    if (!nextChecked) {
      setLocationManuallyDisabled(true);
      setUbicacionActiva(false);
      return;
    }

    // Intentar activar: verificar soporte y estado del navegador
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setUbicacionActiva(false);
      showDanger(
        null,
        'Tu navegador no soporta geolocalización. Contacta con soporte para solucionar el problema.'
      );
      return;
    }

    if (browserPermState === 'denied') {
      setUbicacionActiva(false);
      showDanger(
        null,
        'El permiso de ubicación está bloqueado en tu navegador. Contacta con soporte para solucionar el problema.'
      );
      return;
    }

    const startedAt = Date.now();
    const stateBefore = browserPermState;
    setIsRequestingLocation(true);

    navigator.geolocation.getCurrentPosition(
      () => {
        setIsRequestingLocation(false);
        setLocationManuallyDisabled(false);
        markBrowserLocationGranted(true);
        setBrowserPermState('granted');
        setUbicacionActiva(true);
      },
      async (err) => {
        const stateAfter = await queryBrowserGeolocationState();
        setIsRequestingLocation(false);

        // Si el usuario dio "Permitir" en la ventana emergente pero falló la lectura física del GPS (código != 1)
        if (err?.code !== 1 && stateAfter === 'granted') {
          setLocationManuallyDisabled(false);
          markBrowserLocationGranted(true);
          setBrowserPermState('granted');
          setUbicacionActiva(true);
          return;
        }

        // El usuario rechazó o el navegador bloqueó el permiso: NO activar el switch
        markBrowserLocationGranted(false);
        setUbicacionActiva(false);
        setBrowserPermState(stateAfter);

        const autoBlockedWithoutPrompt = Date.now() - startedAt < 250 && stateBefore !== 'prompt';
        if (stateBefore === 'denied' || autoBlockedWithoutPrompt) {
          showDanger(
            null,
            'El permiso de ubicación está bloqueado en tu navegador. Contacta con soporte para solucionar el problema.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const renderUbicacionSwitch = (idSuffix) => (
    <InputSwitch
      id={`activar-ubicacion-${idSuffix}`}
      label="Activar ubicación"
      subtitle={
        browserPermState === 'denied'
          ? 'Permiso bloqueado en el navegador'
          : ubicacionActiva
          ? 'Permiso de ubicación habilitado'
          : 'Requerido para realizar ventas'
      }
      icon="current-location"
      checked={ubicacionActiva}
      disabled={isRequestingLocation}
      onChange={handleToggleUbicacion}
    />
  );

  const renderEmployeeContent = () => {
    const infoPersonalItems = [
      ...(employeeInfo?.ci || employeeInfo?.documento
        ? [{ clave: 'Documento / CI:', valor: employeeInfo.ci || employeeInfo.documento }]
        : []),
      { clave: 'Celular:', valor: employeeInfo?.celular || employeeInfo?.phone || '--' },
      ...(sucursalName ? [{ clave: 'Sucursal:', valor: sucursalName }] : []),
      { clave: 'Reporta a:', valor: superiorInmediatoNombre },
    ];

    return (
      <div style={{ paddingBottom: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <ColumnInfo
          title="Información Personal"
          noScroll={true}
          items={infoPersonalItems}
        />

        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {renderUbicacionSwitch('emp')}
          <Boton 
            label="Organigrama"
            className="btn-input"
            iconName="sitemap"
            onClick={() => {
              onClose();
              navigate('/recursos-humanos/organigrama', { state: { fromPerfilModal: true, readOnly: true } });
            }}
          />
          <Boton 
            label="Detalles de la versión"
            className="btn-input"
            iconName="info-circle"
            onClick={() => setIsVersionDetailsOpen(true)}
          />
          <Link 
            text="Términos y Condiciones" 
            iconEnd="right-arrow-alt" 
            onClick={() => showDanger(null, 'Los términos y condiciones no están disponibles por el momento')} 
            align="center"
          />
          <p style={{ fontSize: '11px', color: '#a0aec0', textAlign: 'center', margin: '0' }}>Versión {currentVersion}</p>
        </div>
      </div>
    );
  };

  const renderUserContent = () => {
    return (
      <div style={{ paddingBottom: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
        {renderUbicacionSwitch('user')}
        <Accordion title="Detalles de la cuenta" variant="input">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3 style={{ marginBlock: '5px', fontSize: '12px', color: 'var(--black-color)' }}>INFORMACIÓN DEL USUARIO</h3>
            <Input 
              label="Nombre" 
              value={userFirstName} 
              onChange={(e) => { setUserFirstName(e.target.value); setFieldErrors(p => ({...p, userFirstName: false})); }} 
              required={true}
              error={fieldErrors.userFirstName}
            />
            <Input 
              label="Apellido" 
              value={userLastName} 
              onChange={(e) => { setUserLastName(e.target.value); setFieldErrors(p => ({...p, userLastName: false})); }} 
              required={true}
              error={fieldErrors.userLastName}
            />
            <Input 
              label="Teléfono" 
              value={userPhone} 
              onChange={(e) => setUserPhone(e.target.value)} 
            />
            <Input 
              label="Correo Electrónico" 
              value={userEmail} 
              onChange={(e) => { setUserEmail(e.target.value); setFieldErrors(p => ({...p, userEmail: false})); }} 
              required={true}
              error={fieldErrors.userEmail}
            />

            <h3 style={{ marginBlock: '5px', fontSize: '12px', color: 'var(--black-color)' }}>INFORMACIÓN DE LA EMPRESA</h3>
            <Input 
              label="Nombre de la Empresa" 
              value={empresaName} 
              onChange={(e) => { setEmpresaName(e.target.value); setFieldErrors(p => ({...p, empresaName: false})); }} 
              required={true}
              error={fieldErrors.empresaName}
            />
            <Input 
              label="Descripción" 
              tipo="textarea" 
              value={empresaDesc} 
              onChange={(e) => setEmpresaDesc(e.target.value)} 
            />
            <Input 
              label="Código" 
              value={empresaCodigo} 
              onChange={(e) => setEmpresaCodigo(e.target.value)} 
            />
          </div>
        </Accordion>
        <Boton 
          label="Organigrama"
          className="btn-input"
          iconName="sitemap"
          onClick={() => {
            onClose();
            navigate('/recursos-humanos/organigrama', { state: { fromPerfilModal: true, readOnly: true } });
          }}
        />
        <Boton 
          label="Detalles de la versión"
          className="btn-input"
          iconName="info-circle"
          onClick={() => setIsVersionDetailsOpen(true)}
        />
        <Link 
          text="Términos y Condiciones" 
          iconEnd="right-arrow-alt" 
          onClick={() => showDanger(null, 'Los términos y condiciones no están disponibles por el momento')} 
          align="center"
        />
        <p style={{ fontSize: '11px', color: '#a0aec0', textAlign: 'center', margin: '0' }}>Versión {currentVersion}</p>
      </div>
    );
  };

  const profileName = isEmployeeSession
    ? `${employeeInfo?.first_name || ''} ${employeeInfo?.last_name || ''}`.trim() || 'Empleado'
    : `${userFirstName} ${userLastName}`.trim() || 'Usuario';

  const profileSubtitle = isEmployeeSession
    ? employeeInfo?.codigo || employeeInfo?.email || ''
    : userEmail;

  const profileCargo = isEmployeeSession ? cargoName : 'Administrador';

  return (
    <>
      <ModalLateral
        isOpen={isOpen}
        onClose={onClose}
        title="Perfil"
        onConfirm={handleConfirm}
        confirmText="Guardar"
        hideFooter={isEmployeeSession}
        confirmDisabled={!hasChanges}
        loading={loading}
        disableClose={loading}
      >
        <div style={{ paddingRight: '4px', paddingBottom: '8px' }}>
          <style>{`
            .goldBadgeSmall {
              overflow: hidden;
              background: linear-gradient(135deg, #dfa91b 0%, #f5cd58 100%);
              border-radius: 50%;
              padding: 8px;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 2px 8px rgba(223, 169, 27, 0.4);
              position: absolute;
              top: -8px;
              right: -8px;
              z-index: 2;
            }
            .goldBadgeSmall::after {
              content: '';
              position: absolute;
              inset: 0;
              background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
              transform: translateX(-100%);
              animation: shimmerGold 3s linear infinite;
              pointer-events: none;
            }
            @keyframes shimmerGold {
              0% { transform: translateX(-100%); }
              100% { transform: translateX(100%); }
            }
          `}</style>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', margin: '10px 0 20px 0' }}>
            <div 
              style={{ 
                position: 'relative', 
                width: '88px', 
                height: '88px', 
                flexShrink: 0, 
                marginBottom: '14px',
                cursor: !isEmployeeSession ? 'pointer' : 'default' 
              }}
              onClick={!isEmployeeSession ? () => fileInputRef.current?.click() : undefined}
              title={!isEmployeeSession ? "Haz clic para cambiar imagen" : undefined}
            >
              {currentLogo ? (
                <img 
                  src={currentLogo} 
                  alt="Logo" 
                  style={{ width: '100%', height: '100%', borderRadius: '12px', objectFit: 'cover' }} 
                />
              ) : (
                <div style={{ width: '100%', height: '100%', borderRadius: '12px', backgroundColor: 'var(--primary-color-light, #e6f0fa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <i className='bx bxs-building' style={{ color: 'var(--primary-color, #3182ce)', fontSize: '44px' }}></i>
                </div>
              )}

              {!isEmployeeSession && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (currentLogo) {
                      if (previewLogo) {
                        setPreviewLogo(null);
                      } else {
                        setLogoRemoved(true);
                      }
                    } else {
                      fileInputRef.current?.click();
                    }
                  }}
                  title={currentLogo ? "Eliminar logo" : "Modificar logo"}
                  style={{
                    position: 'absolute',
                    bottom: '-6px',
                    right: '-6px',
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    backgroundColor: currentLogo ? '#e53e3e' : 'var(--primary-color)',
                    color: '#ffffff',
                    border: '2px solid #ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                    zIndex: 3,
                    padding: 0,
                    outline: 'none',
                    transition: 'background-color 0.2s ease, transform 0.15s ease'
                  }}
                >
                  <i 
                    className={currentLogo ? 'bx bx-trash' : 'bx bx-pencil'} 
                    style={{ fontSize: '15px' }} 
                  />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
              <span className={inputStyles.switchLabel} style={{ fontSize: '16px', fontWeight: 650, margin: 0, color: 'var(--black-color)' }}>
                {profileName}
              </span>
              <span className={inputStyles.subtitle} style={{ fontSize: '13px', color: '#718096', margin: 0 }}>
                {profileSubtitle}
              </span>
              {profileCargo && (
                <span style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--primary-color)', marginTop: '2px' }}>
                  {profileCargo}
                </span>
              )}
            </div>
          </div>

          {!isEmployeeSession && (
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (event) => {
                    const base64 = event.target.result;
                    const img = new Image();
                    img.onload = () => {
                      const ratio = img.width / img.height;
                      if (ratio < 0.8 || ratio > 1.25) {
                        showDanger(null, 'La imagen debe ser similar a un cuadrado');
                      } else {
                        setPreviewLogo(base64);
                        setLogoRemoved(false);
                      }
                    };
                    img.src = base64;
                  };
                  reader.readAsDataURL(file);
                  e.target.value = '';
                }
              }}
            />
          )}

          {isEmployeeSession ? renderEmployeeContent() : renderUserContent()}
        </div>
      </ModalLateral>

      <ModalInformacion
        isOpen={isVersionDetailsOpen}
        onClose={() => setIsVersionDetailsOpen(false)}
        info={{ ...UPDATE_INFO, version: currentVersion }}
      />
    </>
  );
};

export default ModalPerfil;
