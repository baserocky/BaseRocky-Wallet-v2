import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppRoute = 'home' | 'wallet' | 'developer';

interface RouterContextType {
  currentRoute: AppRoute;
  navigate: (route: AppRoute | string) => void;
}

const RouterContext = createContext<RouterContextType>({
  currentRoute: 'home',
  navigate: () => {}
});

function resolveRouteFromPath(pathname: string, search: string): AppRoute {
  // Check URL query parameters first (?page=wallet, ?page=developer, ?page=home)
  const params = new URLSearchParams(search);
  const pageParam = params.get('page')?.toLowerCase();
  if (pageParam === 'wallet') return 'wallet';
  if (pageParam === 'developer' || pageParam === 'admin') return 'developer';
  if (pageParam === 'home' || pageParam === 'landing') return 'home';

  // Normalize pathname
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

  // Default root '/' is the Landing Page (MetaMask-style home)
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
