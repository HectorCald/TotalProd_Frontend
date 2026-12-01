import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const LayoutContext = createContext();

export const useLayout = () => {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error('useLayout debe ser usado dentro de un LayoutProvider');
  }
  return context;
};

export const LayoutProvider = ({ children }) => {
  // Estado para detectar si es pantalla grande
  const [isLargeScreen, setIsLargeScreen] = useState(false);
  
  // Estado persistente para la barra lateral (scroll y submenús)
  const [openSubmenus, setOpenSubmenus] = useState({});
  const [sidebarScroll, setSidebarScroll] = useState(0);

  // Estado para la barra lateral
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebarCollapsed');
    if (saved !== null) {
      return JSON.parse(saved);
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', JSON.stringify(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // Detectar el tamaño de pantalla
  useEffect(() => {
    const checkScreenSize = () => {
      setIsLargeScreen(window.innerWidth >= 1024);
    };

    // Verificar tamaño inicial
    checkScreenSize();

    // Escuchar cambios de tamaño
    window.addEventListener('resize', checkScreenSize);

    // Cleanup
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Función para toggle de la barra lateral
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => !prev);
  }, []);

  // Función para establecer el estado de la barra lateral
  const setSidebarState = useCallback((collapsed) => {
    setSidebarCollapsed(collapsed);
  }, []);

  const value = useMemo(() => ({
    isLargeScreen,
    sidebarCollapsed,
    toggleSidebar,
    setSidebarState,
    openSubmenus,
    setOpenSubmenus,
    sidebarScroll,
    setSidebarScroll
  }), [isLargeScreen, sidebarCollapsed, toggleSidebar, setSidebarState, openSubmenus, sidebarScroll]);

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
};
