import client from './client';
import { ApiResponse, User } from '../types/api';

export const getMe = async () => {
  const response = await client.get<ApiResponse<User>>('/users/me');
  return response.data;
};

export const updateMe = async (data: { name: string }) => {
  const response = await client.put<ApiResponse<User>>('/users/me', data);
  return response.data;
};

export const updateAvatar = async (file: { uri: string; type: string; name: string }) => {
  const formData = new FormData();
  formData.append('avatar', {
    uri: file.uri,
    type: file.type,
    name: file.name,
  } as any);

  const response = await client.post<ApiResponse<User>>('/users/me/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};
