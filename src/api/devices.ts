import client from './client';
import { ApiResponse, Device } from '../types/api';

export const listDevices = async () => {
  const response = await client.get<ApiResponse<Device[]>>('/devices');
  return response.data;
};

export const upsertDevice = async (data: { clientId: string; name: string; metadata?: Record<string, any> }) => {
  const response = await client.post<ApiResponse<Device>>('/devices', data);
  return response.data;
};

export const deleteDevice = async (id: string) => {
  const response = await client.delete<ApiResponse<any>>(`/devices/${id}`);
  return response.data;
};
