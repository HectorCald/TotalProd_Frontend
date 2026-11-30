import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import styles from './NavBar.module.css';
import LogoAnimation from './LogoAnimation';
import { useLayout } from '../../context/LayoutContext';
import { useUser } from '../../context/UserContext';
import { useEmployee } from '../../context/EmployeeContext';
import Skeleton from '../common/widgets/Skeleton';
import CerrarSesion from './modals/CerrarSesion';
import ModalPerfil from './modals/ModalPerfil';
import ModalDesplegable from '../common/modals/ModalDesplegable';
import InputSelect from '../common/inputs/InputSelect';
import sucursalesService from '../../services/sucursalesService';
import { SideConfigOptions } from '../../constants/SideConfigOptions';

const NavBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;
  const { toggleSidebar, sidebarCollapsed, isLargeScreen } = useLayout();
  const { user: userInfo, loading: userLoading, sucursalSeleccionada: userSucursal, seleccionarSucursal: seleccionarUserSucursal } = useUser();
  const { employee: employeeInfo, loading: employeeLoading, sucursalSeleccionada: employeeSucursal, seleccionarSucursal: seleccionarEmployeeSucursal } = useEmployee();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownView, setDropdownView] = useState('main');
  const [isCerrarSesionOpen, setIsCerrarSesionOpen] = useState(false);
  const [isConfiguracionOpen, setIsConfiguracionOpen] = useState(false);
  const [sucursales, setSucursales] = useState([]);
  const [loadingSucursales, setLoadingSucursales] = useState(false);
  const [hasFetchedSucursales, setHasFetchedSucursales] = useState(false);
  const dropdownRef = useRef(null);

  // Determinar tipo de sesión usando el token para robustez al recargar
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

  const isEmployee = isEmployeeSession;
  const usuario = isEmployeeSession ? employeeInfo : userInfo;
  const loading = isEmployeeSession ? employeeLoading : userLoading;

  const sucursalSeleccionada = isEmployeeSession ? employeeSucursal : userSucursal;
  const seleccionarSucursal = isEmployeeSession ? seleccionarEmployeeSucursal : seleccionarUserSucursal;
  // Empresa propia del usuario/empleado (no la de la sucursal seleccionada, que puede ser de un socio)
  const empresaId = isEmployeeSession
    ? (employeeInfo?.empresa_id || employeeInfo?.sucursal?.empresas?.id || sucursalSeleccionada?.empresas?.id)
    : (userInfo?.empresa_id || sucursalSeleccionada?.empresas?.id);
  const isEverythingLoading = !usuario || !sucursalSeleccionada;
  const canSwitchSucursal = useMemo(() => {
    if (!isEmployeeSession) return true;
    if (employeeInfo) return !!employeeInfo.permisos?.sucursales;
    // Mientras carga, usar el último permiso conocido para no mostrar el skeleton innecesariamente
    return localStorage.getItem('employeeCanSwitchSucursal') === 'true';
  }, [isEmployeeSession, employeeInfo]);

  useEffect(() => {
    if (!isEmployeeSession || !employeeInfo) return;
    localStorage.setItem('employeeCanSwitchSucursal', String(!!employeeInfo.permisos?.sucursales));
  }, [isEmployeeSession, employeeInfo]);

  // En PC siempre se muestra el texto; en mobile solo si no hay selector de sucursal
  const showLogoText = isLargeScreen || !canSwitchSucursal;


  const sucursalesOptions = useMemo(() => {
    if (!empresaId) return [];

    if (isEmployeeSession && employeeInfo && !employeeInfo.permisos?.sucursales) {
      if (employeeInfo.sucursal) {
        return [{
          value: employeeInfo.sucursal.id,
          label: employeeInfo.sucursal.name,
          original: employeeInfo.sucursal
        }];
      }
      return [];
    }

    const isDamabrava = empresaId === '259a05d2-2417-47b0-8bbd-50cd5723aae1';

    const cached = sessionStorage.getItem('ListadoSucursales');
    if (cached) {
      try {
        const opciones = JSON.parse(cached);
        return opciones
          .filter(s => {
            if (isDamabrava) return true;
            return !(s.name && s.name.startsWith('Casa Matriz (') && s.name.endsWith(')'));
          })
          .map(s => ({
            value: s.id,
            label: s.name,
            original: s
          }));
      } catch (e) {
        console.error("Error parsing sucursales cache", e);
      }
    }

    return sucursales;
  }, [empresaId, isEmployeeSession, employeeInfo, sucursales]);

  useEffect(() => {
    if (isEverythingLoading) return;
    if (!empresaId) return;

    const cached = sessionStorage.getItem('ListadoSucursales');
    if (cached) return;

    if (isEmployeeSession && employeeInfo && !employeeInfo.permisos?.sucursales) return;

    const fetchFailsafe = async () => {
      setLoadingSucursales(true);
      try {
        const isDamabrava = empresaId === '259a05d2-2417-47b0-8bbd-50cd5723aae1';
        const response = await sucursalesService.getAll(empresaId, isDamabrava);
        if (response.success && response.data) {
          const filtradas = response.data.filter(s => {
            if (isDamabrava) return true;
            return !(s.name && s.name.startsWith('Casa Matriz (') && s.name.endsWith(')'));
          });
          sessionStorage.setItem('ListadoSucursales', JSON.stringify(filtradas));
          const mapOpciones = filtradas.map(s => ({
            value: s.id,
            label: s.name,
            original: s
          }));
          setSucursales(mapOpciones);
        }
      } catch (error) {
        console.error('Error fetching sucursales failsafe', error);
      } finally {
        setLoadingSucursales(false);
      }
    };

    fetchFailsafe();
  }, [isEverythingLoading, empresaId, isEmployeeSession, employeeInfo]);

  const handleSucursalChange = (val) => {
    if (sucursalSeleccionada?.id === val) return;
    const opt = sucursalesOptions.find(s => s.value === val);
    if (opt) {
      sessionStorage.clear();
      seleccionarSucursal(opt.original);
      navigate('/home');
    }
  };

  const visibleConfigOptions = useMemo(() => {
    if (!isEmployee || !usuario?.modules) return SideConfigOptions;
    return SideConfigOptions.filter(item => {
      if (!item.key) return true;
      return usuario.modules.some(m => {
        if (item.key_submenu) {
          return m.modulos?.clave === item.key && m.name === item.key_submenu;
        }
        return m.modulos?.clave === item.key;
      });
    });
  }, [isEmployee, usuario]);

  // Cerrar dropdown al hacer click fuera (solo desktop; en mobile ModalDesplegable gestiona su cierre)
  useEffect(() => {
    if (!isLargeScreen || !isDropdownOpen) return;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setDropdownView('main');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isLargeScreen, isDropdownOpen]);

  const handleCloseUserMenu = () => {
    setIsDropdownOpen(false);
    setDropdownView('main');
  };

  const getDisplayName = () => {
    if (!usuario) return 'Usuario';
    if (isEmployeeSession) {
      return `${usuario.first_name || ''} ${usuario.last_name || ''}`.trim() || 'Empleado';
    } else {
      return `${usuario.firstName || ''} ${usuario.lastName || ''}`.trim() || 'Usuario';
    }
  };

  const getDisplayEmail = () => {
    if (!usuario) return '';
    return usuario.email || '';
  };

  const displayImage = usuario?.logo_tipo;

  return (
    <nav className={styles.navbar}>
      <div className={styles.leftContainer}>
        <div className={styles.logoContainer}>
          {isEverythingLoading ? (
            <Skeleton
              width={showLogoText ? "140px" : "38px"}
              height={showLogoText ? "35px" : "38px"}
              borderRadius={showLogoText ? "8px" : "50%"}
            />
          ) : (
            <LogoAnimation height="38px" textPosition="right" showText={showLogoText} />
          )}
        </div>
        {isLargeScreen && (
          isEverythingLoading ? (
            <Skeleton width="34px" height="34px" borderRadius="5px" />
          ) : (
            <button className={styles.toggleBtn} onClick={toggleSidebar}>
              <i className={`bx ${sidebarCollapsed ? 'bx-menu' : 'bx-menu-alt-left'}`}></i>
            </button>
          )
        )}

        {isEverythingLoading ? (
          canSwitchSucursal && (
            <div className={styles.sucursalSkeleton}>
              <Skeleton width={isLargeScreen ? "150px" : "100px"} height="35px" borderRadius="8px" />
            </div>
          )
        ) : canSwitchSucursal && (
          <div className={styles.sucursalSelector}>
            <InputSelect
              value={sucursalSeleccionada?.id}
              onChange={handleSucursalChange}
              options={sucursalesOptions}
              placeholder={loadingSucursales ? "Cargando..." : "Seleccionar sucursal"}
              disabled={sucursalesOptions.length <= 1 || loadingSucursales}
              clearable={false}
              style={{ marginBottom: 0 }}
            />
          </div>
        )}
      </div>

      <div className={styles.rightContainer}>
        {isEverythingLoading || !usuario ? (
          <div className={styles.skeletonContainer}>
            <Skeleton width="40px" height="40px" borderRadius="8px" />
            {isLargeScreen && (
              <div className={styles.skeletonText}>
                <Skeleton width="100px" height="15px" />
                <Skeleton width="150px" height="12px" />
              </div>
            )}
          </div>
        ) : (
          <>


            <div className={styles.userProfile} ref={dropdownRef}>
            <div
              className={styles.userInfo}
              onClick={() => {
                setIsDropdownOpen(!isDropdownOpen);
                if (isDropdownOpen) setDropdownView('main');
              }}
            >
              <div className={styles.avatar}>
                {displayImage ? (
                  <img src={displayImage} alt="User Avatar" />
                ) : (
                  <div className={styles.avatarFallback}>
                    <i className='bx bxs-building' style={{ fontSize: '24px' }}></i>
                  </div>
                )}
              </div>
              {isLargeScreen && (
                <div className={styles.userDetails}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={styles.userName}>
                      {getDisplayName()}
                    </span>
                  </div>
                  <span className={styles.userEmail}>{getDisplayEmail()}</span>
                </div>
              )}
            </div>
 
            {isLargeScreen && isDropdownOpen && (
              <div className={styles.dropdownMenu}>
                {dropdownView === 'main' ? (
                  <React.Fragment key="view-main">
                    <button
                      key="btn-perfil"
                      className={styles.dropdownItem}
                      onClick={() => {
                        setIsConfiguracionOpen(true);
                        setIsDropdownOpen(false);
                      }}
                    >
                      <i className='bx bx-user'></i> Perfil
                    </button>
                    {visibleConfigOptions.length > 0 && (
                      <button
                        key="btn-to-config"
                        className={styles.dropdownItem}
                        onClick={() => setDropdownView('configuracion')}
                        style={{ justifyContent: 'space-between' }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <i className='bx bx-cog'></i> Configuración
                        </span>
                        <i className='bx bx-chevron-right' style={{ fontSize: '18px', color: '#999' }}></i>
                      </button>
                    )}
                    <button
                      key="btn-logout"
                      className={`${styles.dropdownItem} ${styles.logoutItem}`}
                      onClick={() => {
                        setIsCerrarSesionOpen(true);
                        setIsDropdownOpen(false);
                      }}
                    >
                      <i className='bx bx-log-out'></i> Cerrar sesión
                    </button>
                  </React.Fragment>
                ) : (
                  <React.Fragment key="view-config">
                    <button
                      key="btn-back-to-main"
                      className={styles.dropdownHeaderBack}
                      onClick={() => setDropdownView('main')}
                    >
                      <i className='bx bx-chevron-left'></i>
                      <span>Configuración</span>
                    </button>
                    {visibleConfigOptions.map((opt) => {
                      const isActive = currentPath === opt.route || (opt.route !== '/' && currentPath.startsWith(opt.route));
                      return (
                        <button
                          key={`config-opt-${opt.id}`}
                          className={`${styles.dropdownItem} ${isActive ? styles.active : ''}`}
                          onClick={() => {
                            navigate(opt.route);
                            setIsDropdownOpen(false);
                            setDropdownView('main');
                          }}
                        >
                          <i className={`bx bx-${opt.icon}`}></i> {opt.title}
                        </button>
                      );
                    })}
                    {visibleConfigOptions.length === 0 && (
                      <div className={styles.dropdownEmpty}>Sin opciones disponibles</div>
                    )}
                  </React.Fragment>
                )}
              </div>
            )}
            {!isLargeScreen && (
              <ModalDesplegable
                isOpen={isDropdownOpen}
                onClose={handleCloseUserMenu}
                title={dropdownView === 'configuracion' ? 'Configuración' : undefined}
                onBack={dropdownView === 'configuracion' ? () => setDropdownView('main') : undefined}
                header={dropdownView === 'main' ? (
                  <div className={styles.dropdownHeaderMobile} style={{ padding: '4px 2px 6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={styles.dropdownUserName}>{getDisplayName()}</span>
                    </div>
                    <span className={styles.dropdownUserEmail}>{getDisplayEmail()}</span>
                  </div>
                ) : undefined}
                options={dropdownView === 'main' ? [
                  {
                    label: 'Perfil',
                    icon: 'user',
                    onClick: () => {
                      setIsConfiguracionOpen(true);
                      handleCloseUserMenu();
                    }
                  },
                  visibleConfigOptions.length > 0 && {
                    label: 'Configuración',
                    icon: 'cog',
                    rightIcon: 'chevron-right',
                    closeOnSelect: false,
                    onClick: () => setDropdownView('configuracion')
                  },
                  {
                    label: 'Cerrar sesión',
                    icon: 'log-out',
                    color: '#e53935',
                    onClick: () => {
                      setIsCerrarSesionOpen(true);
                      handleCloseUserMenu();
                    }
                  }
                ].filter(Boolean) : visibleConfigOptions.map((opt) => {
                  const isActive = currentPath === opt.route || (opt.route !== '/' && currentPath.startsWith(opt.route));
                  return {
                    label: opt.title,
                    icon: opt.icon,
                    active: isActive,
                    onClick: () => {
                      navigate(opt.route);
                      handleCloseUserMenu();
                    }
                  };
                })}
              >
                {dropdownView === 'configuracion' && visibleConfigOptions.length === 0 && (
                  <div className={styles.dropdownEmpty}>Sin opciones disponibles</div>
                )}
              </ModalDesplegable>
            )}
            </div>
          </>
        )}
      </div>
      {isCerrarSesionOpen && (
        <CerrarSesion
          isOpen={isCerrarSesionOpen}
          onClose={() => setIsCerrarSesionOpen(false)}
        />
      )}
      {isConfiguracionOpen && (
        <ModalPerfil
          isOpen={isConfiguracionOpen}
          onClose={() => setIsConfiguracionOpen(false)}
        />
      )}
    </nav>
  );
};

export default NavBar;
