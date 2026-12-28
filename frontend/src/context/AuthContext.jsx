import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({ currency_symbol: '$', shop_name: 'ServiceSphere Repair Center' });
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const data = await api.get('/notifications');
      setUnreadCount(data.unread_count || 0);
    } catch {
      // silently ignore polling errors
    }
  }, []);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      if (data.settings) setSettings(data.settings);
      await refreshNotifications();
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!user) return undefined;
    const interval = setInterval(() => {
      refreshNotifications();
    }, 60000);
    return () => clearInterval(interval);
  }, [user, refreshNotifications]);

  const login = async (email, password, expectedRole) => {
    const payload = { email, password };
    if (expectedRole) payload.expected_role = expectedRole;
    const data = await api.post('/auth/login', payload);
    setStoredToken(data.token);
    setUser(data.user);
    await loadSession();
    return data.user;
  };

  const register = async (payload) => {
    const data = await api.post('/auth/register', payload);
    setStoredToken(data.token);
    setUser(data.user);
    await loadSession();
    return data.user;
  };

  const setupOwner = async (payload) => {
    const data = await api.post('/auth/setup', payload);
    setStoredToken(data.token);
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    await loadSession();
    return data.user;
  };

  const loginWithOtp = async (email, code, expectedRole) => {
    const payload = { email, code };
    if (expectedRole) payload.expected_role = expectedRole;
    const data = await api.post('/auth/otp/login', payload);
    setStoredToken(data.token);
    setUser(data.user);
    await loadSession();
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setUnreadCount(0);
  };

  const value = {
    user,
    settings,
    setSettings,
    loading,
    unreadCount,
    setUnreadCount,
    refreshNotifications,
    login,
    loginWithOtp,
    register,
    setupOwner,
    logout,
    reloadSession: loadSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
