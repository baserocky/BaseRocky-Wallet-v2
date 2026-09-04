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
  // 1. Check URL query parameters first (?page=wallet, ?app=wallet, ?view=wallet)
  const params = new URLSearchParams(search);
  const explicitRoute =
    params.get('page')?.toLowerCase() ||
    params.get('app')?.toLowerCase() ||
    params.get('view')?.toLowerCase() ||
    params.get('tab')?.toLowerCase();

  if (explicitRoute === 'wallet') return 'wallet';
  if (explicitRoute === 'developer' || explicitRoute === 'admin') return 'developer';
  if (explicitRoute === 'home' || explicitRoute === 'landing') return 'home';

  // 2. Normalize pathname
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

  // 3. Native Android APK (Capacitor) or Standalone PWA environment check:
  // When running inside the Android APK, ALWAYS default directly to the Web3 Wallet!
  if (NativeBridge.isNativeApp()) {
    return 'wallet';
  }

  // 4. Returning User & Local Storage State:
  // If the user already created/imported a wallet, open the wallet directly
  if (typeof window !== 'undefined') {
    const lastSavedRoute = localStorage.getItem('baserocky_last_route') as AppRoute | null;
    if (lastSavedRoute === 'wallet') {
      return 'wallet';
    }
    if (lastSavedRoute === 'developer') {
      return 'developer';
    }

    const hasVault =
      localStorage.getItem('baserocky_vault_v1') ||
      localStorage.getItem('baserocky_active_wallet') ||
      localStorage.getItem('baserocky_wallets');

    if (hasVault && lastSavedRoute !== 'home') {
      return 'wallet';
    }
  }

  // 5. Default for public web visitors to root domain '/': Landing Page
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
