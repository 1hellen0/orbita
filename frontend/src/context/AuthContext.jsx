import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, TOKEN_KEY, USER_KEY, setOnUnauthorized, clearSessionStorage } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_KEY);
    if (activeToken) {
      try {
        await api.post('/auth/logout', {}, { token: activeToken, skipUnauthorizedHandler: true });
      } catch (_err) {
        // Incluso si la red falla, limpiamos la sesión local sin trabar al usuario
      }
    }
    clearSessionStorage();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setToken(null);
      setUser(null);
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await api.get('/auth/me', { token });
        if (active && data?.usuario) {
          const primary = data.membresias?.[0] || null;
          const hydrated = {
            ...data.usuario,
            rol: primary?.rol || user?.rol || null,
            organizacion_id: primary?.organizacion_id || user?.organizacion_id || null,
            organizacion_nombre: primary?.organizacion_nombre || user?.organizacion_nombre || null,
            membresias: data.membresias || [],
          };
          setUser(hydrated);
          localStorage.setItem(USER_KEY, JSON.stringify(hydrated));
        }
      } catch (_err) {
        if (active) logout();
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = async ({ correo, password }) => {
    const data = await api.post('/auth/login', { correo, password }, { token: null });
    const sessionUser = {
      ...data.usuario,
      rol: data.rol,
      organizacion_id: data.organizacion_id,
      membresias: data.membresias || [],
    };
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(sessionUser));
    setToken(data.token);
    setUser(sessionUser);
    return sessionUser;
  };

  const register = async (payload) => {
    const data = await api.post('/auth/register', payload, { token: null });
    const sessionUser = {
      ...data.usuario,
      rol: data.rol,
      organizacion_id: data.organizacion?.id || null,
      organizacion_nombre: data.organizacion?.nombre || null,
    };
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(sessionUser));
    setToken(data.token);
    setUser(sessionUser);
    return sessionUser;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return ctx;
}
