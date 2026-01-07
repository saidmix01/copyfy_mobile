import client from './client';
import { ApiResponse, LogEvent, PaginatedResponse } from '../types/api';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const APP_VERSION = Constants.expoConfig?.version || '1.0.0';
const PLATFORM = Platform.OS;

export const listLogEvents = async (params: {
  severity?: string;
  errorType?: string;
  page?: number;
  limit?: number;
}) => {
  const response = await client.get<ApiResponse<PaginatedResponse<LogEvent>>>('/logs/events', {
    params,
    headers: {
      'x-app-version': APP_VERSION,
      'x-platform': PLATFORM,
    },
  });
  return response.data;
};

export const getLogEvent = async (id: string) => {
  const response = await client.get<ApiResponse<LogEvent>>(`/logs/events/${id}`, {
    headers: {
      'x-app-version': APP_VERSION,
      'x-platform': PLATFORM,
    },
  });
  return response.data;
};

export const getLogGroups = async (params: {
  severity?: string;
  errorType?: string;
  limit?: number;
  from?: string;
}) => {
  const response = await client.get<ApiResponse<any>>('/logs/events/groups', {
    params,
    headers: {
      'x-app-version': APP_VERSION,
      'x-platform': PLATFORM,
    },
  });
  return response.data;
};
