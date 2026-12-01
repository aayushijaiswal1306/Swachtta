import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { dataService } from '../services/dataService';
import type { Profile, UserRole } from '../types';

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Profile>;
  loginDemoRole: (role: UserRole) => Promise<Profile>;
  registerCitizen: (
    name: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<Profile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getPortalHome(role: UserRole): string {
  switch (role) {
    case 'municipal_officer':
      return '/municipal/incoming';
    case 'field_officer':
      return '/field/tasks';
    case 'citizen':
    default:
      return '/citizen/dashboard';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    dataService
      .getCurrentProfile()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const profile = await dataService.login(email, password);
    setUser(profile);
    return profile;
  }, []);

  const loginDemoRole = useCallback(async (role: UserRole) => {
    const profile = await dataService.loginDemoRole(role);
    setUser(profile);
    return profile;
  }, []);

  const registerCitizen = useCallback(
    async (name: string, email: string, password: string, phone?: string) => {
      const profile = await dataService.registerCitizen(name, email, password, phone);
      setUser(profile);
      return profile;
    },
    []
  );

  const logout = useCallback(async () => {
    await dataService.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginDemoRole, registerCitizen, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
