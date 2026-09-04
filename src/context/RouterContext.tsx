import React, { createContext, useContext, useState, useEffect } from 'react';
import { NativeBridge } from '../services/nativeBridge';

export type AppRoute = 'home' | 'wallet' | 'developer';

interface RouterContextType {
  currentRoute: AppRoute;
  navigate: (route: AppRoute | string) => void;
}

const RouterContext = createContext<RouterContextType>({
  currentRoute: 'wallet',
  navigate: () => {}
});

function resolveRouteFromPath(pathname: string, search: string): AppRoute {
  // 1. In Native Android APK (Capacitor / Android WebView / Native app):
  // ALWAYS default to 'wallet'! Only the wallet exists in the APK.
  if (NativeBridge.isNativeApp()) {
    const params = new URLSearchParams(search);
    if (params.get('page') === 'developer' || pathname.startsWith('/developer')) {
      return 'developer';
    }
    return 'wallet';
  }

  // 2. Explicit query parameters (?page=wallet, ?page=developer, ?page=home)
  const params = new URLSearchParams(search);
  const explicitRoute =
    params.get('page')?.toLowerCase() ||
    params.get('app')?.toLowerCase() ||
    params.get('view')?.toLowerCase() ||
    params.get('tab')?.toLowerCase();

  if (explicitRoute === 'wallet') return 'wallet';
  if (explicitRoute === 'developer' || explicitRoute === 'admin') return 'developer';
  if (explicitRoute === 'home' || explicitRoute === 'landing') return 'home';

  // 3. Explicit URL Pathname
  const cleanPath = pathname.toLowerCase().replace(/\/+$/, '') || '/';

  if (cleanPath === '/developer' || cleanPath.startsWith('/developer')) {
    return 'developer';
  }
  if (cleanPath === '/wallet' || cleanPath.startsWith('/wallet')) {
    return 'wallet';
  }
  if (cleanPath === '/home' || cleanPath.startsWith('/home')) {
    return 'home';
  }

  // 4. Default for Web Front Page (https://baserocky.com/ or '/'):
  // ALWAYS THE LANDING PAGE!
  return 'home';
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      return resolveRouteFromPath(window.location.pathname, window.location.search);
    }
    return 'home';
  });

  useEffect(() => {
    const handlePopState = () => {
      const next = resolveRouteFromPath(window.location.pathname, window.location.search);
      setCurrentRoute(next);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (target: AppRoute | string) => {
    let nextRoute: AppRoute = 'home';
    let targetPath = '/';

    if (target === 'wallet' || target === '/wallet') {
      nextRoute = 'wallet';
      targetPath = '/wallet';
    } else if (target === 'developer' || target === '/developer') {
      nextRoute = 'developer';
      targetPath = '/developer';
    } else if (target === 'home' || target === '/home' || target === '/') {
      nextRoute = 'home';
      targetPath = target === '/home' ? '/home' : '/';
    } else {
      nextRoute = resolveRouteFromPath(target, '');
      targetPath = target;
    }

    // If inside Native Android APK, landing page is disabled - keep user in wallet
    if (NativeBridge.isNativeApp() && nextRoute === 'home') {
      nextRoute = 'wallet';
      targetPath = '/wallet';
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('baserocky_last_route', nextRoute);
      } catch {
        // ignore
      }
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      // Scroll to top upon navigation
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setCurrentRoute(nextRoute);
  };

  return (
    <RouterContext.Provider value={{ currentRoute, navigate }}>
      {children}
    </RouterContext.Provider>
  );
};

export const useAppRouter = () => useContext(RouterContext);
