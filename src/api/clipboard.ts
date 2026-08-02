import client from './client';
import { ApiResponse, ClipboardItem } from '../types/api';

export const listClipboard = async (params: { since?: string; clientId?: string; deviceId?: string }) => {
  const response = await client.get<ApiResponse<ClipboardItem[]>>('/clipboard', { params });
  return response.data;
};

export const createClipboardItem = async (data: { type: 'text' | 'image' | 'file'; value: string; clientId: string }) => {
  const response = await client.post<ApiResponse<ClipboardItem>>('/clipboard', data);
  return response.data;
};

export const updateClipboardItem = async (id: string, data: Partial<ClipboardItem>) => {
  const response = await client.put<ApiResponse<ClipboardItem>>(`/clipboard/${id}`, data);
  return response.data;
};

export const deleteClipboardItem = async (id: string) => {
  const response = await client.delete<ApiResponse<any>>(`/clipboard/${id}`);
  return response.data;
};

export const deleteClipboardByClient = async (clientId: string) => {
  const response = await client.delete<ApiResponse<any>>(`/clipboard/by-client/${clientId}`);
  return response.data;
};

export const deleteClipboardByValue = async (data: { clientId: string; value: string }) => {
  const response = await client.post<ApiResponse<any>>('/clipboard/by-value', data);
  return response.data;
};

export const attachFile = async (id: string, file: { uri: string; type: string; name: string }) => {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    type: file.type,
    name: file.name,
  } as any); // Type cast as 'any' because React Native FormData type definition can be strict

  const response = await client.post<ApiResponse<ClipboardItem>>(`/clipboard/${id}/attachments`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const syncClipboard = async (data: { clientId: string; userId?: string; changes: any[] }) => {
  const response = await client.post<ApiResponse<any>>('/clipboard/sync', data);
  return response.data;
};
