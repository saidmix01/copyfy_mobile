import React, { createContext, useState, useContext, useEffect } from 'react';
import { getToken, saveToken, saveRefreshToken, removeToken } from '../utils/storage';
import { User } from '../types/api';
import { getMe } from '../api/users';

interface AuthContextData {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (token: string, refreshToken: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStorageData();
  }, []);

  async function loadStorageData() {
    try {
      const token = await getToken();
      if (token) {
        try {
          const response = await getMe();
          let userData = null;

          if (response && response.data) {
            userData = response.data;
          } else if ((response as any).user) {
            userData = (response as any).user;
          } else {
            userData = response;
          }

          // Check if user is nested
          if (userData && (userData as any).user) {
             userData = (userData as any).user;
          }

          setUser(userData);
        } catch (error) {
          console.log('Token expired or invalid, logging out...');
          await signOut();
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }

  async function signIn(token: string, refreshToken: string, userData: User) {
    await saveToken(token);
    if (refreshToken) {
      await saveRefreshToken(refreshToken);
    }
    setUser(userData);
  }

  async function signOut() {
    await removeToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
