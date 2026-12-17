import React, { createContext, useContext, useState } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('arnold_gym_token'));
  const [username, setUsername] = useState(() => localStorage.getItem('arnold_gym_user'));

  const login = async (user, password) => {
    const res = await apiClient.post('/auth/login', { username: user, password });
    const { token: jwt, username: loggedInUser } = res.data;
    localStorage.setItem('arnold_gym_token', jwt);
    localStorage.setItem('arnold_gym_user', loggedInUser);
    setToken(jwt);
    setUsername(loggedInUser);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('arnold_gym_token');
    localStorage.removeItem('arnold_gym_user');
    setToken(null);
    setUsername(null);
  };

  const value = {
    token,
    username,
    isAuthenticated: Boolean(token),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

