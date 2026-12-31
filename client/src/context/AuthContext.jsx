import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api, getToken, setToken, registerDisconnectHandler } from '../lib/api.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [capabilities, setCapabilities] = useState(null);
  const [activeUser, setActiveUser] = useState('root');
  const [checking, setChecking] = useState(true);
  const [connected, setConnected] = useState(false);
  const lastCapsFetchRef = React.useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const handleDisconnect = useCallback(
    (msg) => {
      setToken('');
      setSession(null);
      setCapabilities(null);
      setConnected(false);
      toast.push({
        type: 'error',
        title: 'SSH connection lost',
        message: msg || 'Redirecting to login...',
        duration: 5000,
      });
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    },
    [navigate, location.pathname, toast]
  );

  useEffect(() => {
    registerDisconnectHandler(handleDisconnect);
  }, [handleDisconnect]);

  const checkSession = useCallback(async (refresh = false) => {
    const token = getToken();
    if (!token) {
      setSession(null);
      setCapabilities(null);
      setConnected(false);
      setChecking(false);
      return false;
    }
    try {
      const res = await api.get(`/api/auth/session${refresh ? '?refresh=1' : ''}`, {
        silentDisconnect: true,
      });
      setSession(res.session);
      setCapabilities(res.capabilities);
      setConnected(true);
      setChecking(false);
      lastCapsFetchRef.current = Date.now();
      return true;
    } catch {
      setToken('');
      setSession(null);
      setCapabilities(null);
      setConnected(false);
      setChecking(false);
      return false;
    }
  }, []);

  useEffect(() => {
    checkSession(true);
  }, [checkSession]);

  // Periodic SSH heartbeat every 30s while logged in
  useEffect(() => {
    if (!connected) return;
    const timer = setInterval(async () => {
      try {
        await api.get('/api/auth/session', { silentDisconnect: true });
      } catch (err) {
        if (err?.isDisconnect) {
          handleDisconnect('SSH session expired or server connection was lost.');
        }
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [connected, handleDisconnect]);

  const login = async (payload) => {
    const res = await api.post('/api/auth/login', payload, { silentDisconnect: true });
    setToken(res.token);
    setSession(res.session);
    setCapabilities(res.capabilities);
    setConnected(true);
    setActiveUser(res.session?.username || 'root');
    lastCapsFetchRef.current = Date.now();
    return res;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout', {}, { silentDisconnect: true });
    } catch {}
    setToken('');
    setSession(null);
    setCapabilities(null);
    setConnected(false);
    toast.push({ type: 'info', title: 'SSH session closed', message: 'You have disconnected from the server.' });
    navigate('/login', { replace: true });
  };

  const refreshCapabilities = useCallback(() => {
    // Avoid redundant ping + capability scan right after login or initial check
    if (Date.now() - lastCapsFetchRef.current < 8_000) {
      return Promise.resolve(true);
    }
    return checkSession(true);
  }, [checkSession]);

  return (
    <AuthContext.Provider
      value={{
        session,
        capabilities,
        activeUser,
        setActiveUser,
        checking,
        connected,
        login,
        logout,
        refreshCapabilities,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
