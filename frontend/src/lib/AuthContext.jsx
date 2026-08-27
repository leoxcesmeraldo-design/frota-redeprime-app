import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadProfiles = useCallback(async () => {
    try {
      const list = await api.get('/auth/profiles');
      setProfiles(list || []);
    } catch (e) { /* offline with no cache yet — profiles stays empty, UI shows a message */ }
  }, []);

  useEffect(() => {
    (async () => {
      const token = api.getToken();
      if (token) {
        try {
          const me = await api.get('/auth/me');
          setUser(me);
        } catch (e) {
          // token invalid/expired — fall through to the login screen
          api.logout();
        }
      }
      await loadProfiles();
      setLoading(false);
    })();
  }, [loadProfiles]);

  async function login(userId, pin) {
    const u = await api.login(userId, pin);
    setUser(u);
    return u;
  }

  function logout() {
    api.logout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, profiles, loading, login, logout, reloadProfiles: loadProfiles }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
