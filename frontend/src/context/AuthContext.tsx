import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { authApi } from '@/services/api/firstGearServices';
import { isLiveApiEnabled } from '@/services/api/httpClient';
import { DEMO_USERS } from '@/services/api/mockData';
import type { AuthUser, UserRole } from '@/types/domain';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, role?: UserRole) => Promise<AuthUser>;
  switchRole: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_USER_KEY = 'firstgear_auth_user';
const STORAGE_TOKEN_KEY = 'firstgear_auth_token';

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'OWNER':
      return '/dashboard';
    case 'STAFF':
      return '/staff-dashboard';
    case 'INSTRUCTOR':
      return '/instructor-dashboard';
    case 'LEARNER':
      return '/learner-dashboard';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_USER_KEY);
      const savedToken = localStorage.getItem(STORAGE_TOKEN_KEY);
      if (saved && (!isLiveApiEnabled() || savedToken)) {
        return JSON.parse(saved) as AuthUser;
      }
    } catch {
      // Ignore storage errors
    }
    return isLiveApiEnabled() ? null : DEMO_USERS.OWNER;
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_USER_KEY);
    }
  }, [user]);

  const login = useCallback(async (email: string, password: string, role?: UserRole) => {
    setIsLoading(true);
    try {
      const response = await authApi.login(email, password, role);
      localStorage.setItem(STORAGE_TOKEN_KEY, response.token);
      setUser(response.user);
      return response.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const switchRole = useCallback((role: UserRole) => {
    const nextUser = DEMO_USERS[role];
    localStorage.setItem(STORAGE_TOKEN_KEY, `fg-demo-${role.toLowerCase()}-token`);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    if (isLiveApiEnabled()) {
      void authApi.logout().catch(() => {
        // Stateless JWT logout clears local token even if server is unreachable
      });
    }
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        switchRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
