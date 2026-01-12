import client, { BASE_URL } from './client';
import { ApiResponse, FileItem } from '../types/api';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';

// Re-export FileItem for convenience
export type { FileItem };

export interface FilesListResponse {
  items: FileItem[];
  page: number;
  limit: number;
  total: number;
  storage?: {
    usedBytes: number;
    availableBytes: number;
    quotaBytes: number;
  };
}

export const uploadFile = async (file: { uri: string; type: string; name: string }, clientId: string) => {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    type: file.type,
    name: file.name,
  } as any);

  const response = await client.post<ApiResponse<any>>('/api/files/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
      'x-device-id': clientId,
    },
  });
  return response.data;
};

export const listFiles = async (params: { clientId: string; limit?: number }): Promise<FilesListResponse> => {
  console.log('[listFiles] Calling API with params:', params);
  
  try {
    const response = await client.get<ApiResponse<FilesListResponse>>('/api/files', {
      params: {
        clientId: params.clientId,
        limit: params.limit || 100,
      },
    });
    
    console.log('[listFiles] API Response status:', response.status);
    console.log('[listFiles] API Response data:', JSON.stringify(response.data, null, 2));
    
    // The API returns { success: true, data: { items, page, limit, total, storage } }
    if (response.data.success && response.data.data) {
      console.log('[listFiles] Parsed data.items count:', response.data.data.items?.length || 0);
      return response.data.data;
    } else {
      console.error('[listFiles] Unexpected response structure:', response.data);
      throw new Error('Respuesta inesperada del servidor');
    }
  } catch (error: any) {
    console.error('[listFiles] Error calling API:', error);
    console.error('[listFiles] Error response:', error?.response?.data);
    console.error('[listFiles] Error status:', error?.response?.status);
    throw error;
  }
};

export const downloadFile = async (fileId: string): Promise<string> => {
  const token = await SecureStore.getItemAsync('token');
  
  const downloadUri = `${BASE_URL}/api/files/${fileId}/download`;
  const fileName = `file_${fileId}_${Date.now()}`;
  // Use documentDirectory as cacheDirectory may not be available in all versions
  const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  const fileUri = cacheDir + fileName;
  
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const downloadResult = await FileSystem.downloadAsync(downloadUri, fileUri, {
    headers,
  });
  
  if (downloadResult.status !== 200) {
    throw new Error('Failed to download file');
  }
  
  return downloadResult.uri;
};

export const deleteFile = async (fileId: string): Promise<void> => {
  await client.delete(`/api/files/${fileId}`);
};
