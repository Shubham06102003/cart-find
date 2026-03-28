import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import api from '../utils/api';

interface User {
  user_id: string;
  name: string;
  email: string;
  role: string;
  picture?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isVendorMode: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role: string) => Promise<void>;
  loginWithGoogle: (sessionId: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleVendorMode: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVendorMode, setIsVendorMode] = useState(false);

  const loginWithGoogle = useCallback(async (sessionId: string) => {
    const response = await api.post('/api/auth/google-session', { session_id: sessionId });
    await AsyncStorage.setItem('auth_token', response.data.token);
    setUser(response.data.user);
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      // CRITICAL: If returning from OAuth callback, skip the /me check.
      // AuthCallback will exchange the session_id and establish the session first.
      if (Platform.OS === 'web') {
        const hash = window.location.hash;
        if (hash?.includes('session_id=')) {
          const sessionId = hash.split('session_id=')[1]?.split('&')[0];
          if (sessionId) {
            await loginWithGoogle(sessionId);
            window.history.replaceState(null, '', window.location.pathname);
            setLoading(false);
            return;
          }
        }
      }

      const token = await AsyncStorage.getItem('auth_token');
      if (token) {
        const response = await api.get('/api/auth/me');
        setUser(response.data);
        if (response.data.role === 'vendor') {
          const savedMode = await AsyncStorage.getItem('vendor_mode');
          setIsVendorMode(savedMode === 'true');
        }
      }
    } catch {
      await AsyncStorage.removeItem('auth_token');
    } finally {
      setLoading(false);
    }
  }, [loginWithGoogle]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', { email, password });
    await AsyncStorage.setItem('auth_token', response.data.token);
    setUser(response.data.user);
  };

  const register = async (name: string, email: string, password: string, role: string) => {
    const response = await api.post('/api/auth/register', { name, email, password, role });
    await AsyncStorage.setItem('auth_token', response.data.token);
    setUser(response.data.user);
  };

  const logout = async () => {
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('vendor_mode');
    setUser(null);
    setIsVendorMode(false);
  };

  const toggleVendorMode = async () => {
    const newMode = !isVendorMode;
    setIsVendorMode(newMode);
    await AsyncStorage.setItem('vendor_mode', String(newMode));
  };

  const refreshUser = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
    } catch {}
  };

  return (
    <AuthContext.Provider value={{ user, loading, isVendorMode, login, register, loginWithGoogle, logout, toggleVendorMode, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};
