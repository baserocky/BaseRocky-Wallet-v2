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
  // The Web3 Wallet is ALWAYS served!
  if (NativeBridge.isNativeApp()) {
    const params = new URLSearchParams(search);
    if (params.get('page') === 'developer' || pathname.startsWith('/developer')) {
      return 'developer';
    }
    return 'wallet';
  }

  // 2. On the Web Browser:
  const cleanPath = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const explicitRoute = params.get('page')?.toLowerCase() || params.get('app')?.toLowerCase();

  if (cleanPath === '/developer' || explicitRoute === 'developer') {
    return 'developer';
  }

  // Developer preview mode override if needed for testing in browser:
  if (params.get('dev_wallet') === 'true') {
    return 'wallet';
  }

  // Privatized on Web Browser: Web visitors cannot open the wallet directly via browser.
  // The wallet is strictly reserved for the official Android APK.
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
    const isNative = NativeBridge.isNativeApp();

    if (target === 'developer' || target === '/developer') {
      nextRoute = 'developer';
      targetPath = '/developer';
    } else if (target === 'wallet' || target === '/wallet') {
      if (isNative) {
        nextRoute = 'wallet';
        targetPath = '/wallet';
      } else {
        // Privatized on Web: Web visitors remain on home
        nextRoute = 'home';
        targetPath = '/';
      }
    } else if (target === 'home' || target === '/home' || target === '/') {
      if (isNative) {
        nextRoute = 'wallet';
        targetPath = '/wallet';
      } else {
        nextRoute = 'home';
        targetPath = '/';
      }
    } else {
      nextRoute = resolveRouteFromPath(target, '');
      targetPath = target;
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
