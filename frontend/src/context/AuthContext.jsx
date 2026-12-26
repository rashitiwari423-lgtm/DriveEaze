import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../services/api/apiClient.js';
import { fetchCurrentUserRequest, loginRequest, logoutRequest } from '../services/auth/authApi.js';
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  saveStoredAuth,
} from '../utils/authStorage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore and verify persisted session on initial mount / page refresh
  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();

    if (!storedToken) {
      setIsLoading(false);
      return undefined;
    }

    fetchCurrentUserRequest()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        saveStoredAuth(storedToken, profile);
      })
      .catch((err) => {
        if (!active) return;
        // Clear invalid/expired tokens; keep cached user only if backend is temporarily unreachable
        if (err?.status === 401 || err?.status === 403) {
          clearSession();
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const response = await loginRequest({ email, password });
    saveStoredAuth(response.token, response.user);
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    const currentToken = getStoredToken();
    clearSession();
    if (currentToken) {
      await logoutRequest().catch(() => null);
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      logout,
    }),
    [user, token, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
