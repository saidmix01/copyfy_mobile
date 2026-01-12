import client from './client';
import * as SecureStore from 'expo-secure-store';
import { AuthResponse, ApiResponse } from '../types/api';

export const register = async (data: { email: string; password: string; name: string }) => {
  const response = await client.post<ApiResponse<AuthResponse>>('/auth/register', data);
  if (response.data?.data?.token) {
    await SecureStore.setItemAsync('token', response.data.data.token);
  }
  if (response.data?.data?.refreshToken) {
    await SecureStore.setItemAsync('refreshToken', response.data.data.refreshToken);
  }
  return response.data;
};

export const login = async (data: { email: string; password: string }) => {
  const response = await client.post<ApiResponse<AuthResponse>>('/auth/login', data);
  if (response.data?.data?.token) {
    await SecureStore.setItemAsync('token', response.data.data.token);
  }
  if (response.data?.data?.refreshToken) {
    await SecureStore.setItemAsync('refreshToken', response.data.data.refreshToken);
  }
  return response.data;
};

export const refreshToken = async () => {
  const refreshToken = await SecureStore.getItemAsync('refreshToken');
  if (!refreshToken) throw new Error('No refresh token available');

  const response = await client.post<ApiResponse<AuthResponse>>('/auth/refresh', { refreshToken });
  if (response.data?.data?.token) {
    await SecureStore.setItemAsync('token', response.data.data.token);
  }
  if (response.data?.data?.refreshToken) {
    await SecureStore.setItemAsync('refreshToken', response.data.data.refreshToken);
  }
  return response.data;
};

export const forgotPassword = async (email: string) => {
  const response = await client.post<ApiResponse<any>>('/auth/forgot-password', { email });
  return response.data;
};

export const resetPassword = async (data: { token: string; password: string }) => {
  const response = await client.post<ApiResponse<any>>('/auth/reset-password', data);
  return response.data;
};

export const logout = async () => {
  await SecureStore.deleteItemAsync('token');
  await SecureStore.deleteItemAsync('refreshToken');
};
