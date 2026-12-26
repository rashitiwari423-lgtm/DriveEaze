import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  apiClient,
  setAccessToken,
  setSessionExpiredHandler,
} from '@/api/client';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/lib/secureStorage';

export type UserRole = 'OWNER' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  active: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  isRestoring: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'OWNER':
    case 'STAFF':
      return '/(admin)';
    case 'INSTRUCTOR':
      return '/(instructor)';
    case 'LEARNER':
      return '/(learner)';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  const clearLocalSession = useCallback(async () => {
    setAccessToken(null);
    await clearRefreshToken();
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
    });

    let active = true;
    (async () => {
      try {
        const storedRefresh = await getRefreshToken();
        if (!storedRefresh) {
          return;
        }
        const refreshRes = await apiClient.post<{
          accessToken: string;
          refreshToken?: string;
        }>('/auth/refresh', { refreshToken: storedRefresh });

        setAccessToken(refreshRes.data.accessToken);
        if (refreshRes.data.refreshToken) {
          await saveRefreshToken(refreshRes.data.refreshToken);
        }

        const meRes = await apiClient.get<AuthUser>('/auth/me');
        if (active) {
          setUser(meRes.data);
        }
      } catch {
        if (active) {
          await clearLocalSession();
        }
      } finally {
        if (active) {
          setIsRestoring(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [clearLocalSession]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiClient.post<{
      token?: string;
      accessToken?: string;
      refreshToken?: string;
      user: AuthUser;
    }>('/auth/login', {
      email: email.trim().toLowerCase(),
      password,
      clientType: 'mobile',
    });

    const accessToken = response.data.accessToken ?? response.data.token;
    if (!accessToken) {
      throw new Error('Authentication token missing from server response.');
    }

    setAccessToken(accessToken);
    if (response.data.refreshToken) {
      await saveRefreshToken(response.data.refreshToken);
    }
    setUser(response.data.user);
    return response.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Proceed with clearing device session even if server is unreachable.
    } finally {
      await clearLocalSession();
    }
  }, [clearLocalSession]);

  const value = useMemo(
    () => ({ user, isRestoring, login, logout }),
    [user, isRestoring, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
