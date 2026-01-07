import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const BASE_URL = 'https://copyfy.webcolsoluciones.com.co';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 60000, // 60 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

client.interceptors.request.use(
  async (config) => {
    // Log Request
    const fullUrl = `${config.baseURL || ''}${config.url}`;
    const params = config.params ? `?${new URLSearchParams(config.params).toString()}` : '';
    console.log(`[API Request] ${config.method?.toUpperCase()} ${fullUrl}${params}`, config.data ? JSON.stringify(config.data) : '');
    
    try {
      const token = await SecureStore.getItemAsync('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error reading token from SecureStore', error);
    }
    return config;
  },
  (error) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

client.interceptors.response.use(
  (response) => {
    // Log Response
    console.log(`[API Response] ${response.status} ${response.config.url}`, JSON.stringify(response.data));
    return response;
  },
  async (error) => {
    // Log Error Response
    if (error.response) {
      console.error(`[API Error] ${error.response.status} ${error.config.url}`, JSON.stringify(error.response.data));
    } else {
      console.error('[API Error] Network/Unknown', error.message);
    }
    return Promise.reject(error);
  }
);

export default client;
