export interface ApiResponse<T> {
  data: T;
  message?: string;
  success?: boolean;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Device {
  id: string;
  clientId: string;
  name: string;
  metadata?: Record<string, any>;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClipboardItem {
  id: string;
  type: 'text' | 'image' | 'file';
  value: string;
  clientId: string;
  userId: string;
  favorite: boolean;
  attachments?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LogEvent {
  id: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  errorType: string;
  message: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FileItem {
  id: string;
  userId: string;
  deviceId: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  createdAt: string;
  updatedAt: string;
  Device?: {
    id: string;
    clientId: string;
  };
}