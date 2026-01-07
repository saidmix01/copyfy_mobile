import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

const CLIENT_ID_KEY = 'client_id';

export const getClientId = async (): Promise<string> => {
  let clientId = await SecureStore.getItemAsync(CLIENT_ID_KEY);
  
  if (!clientId) {
    // Generate a simple unique ID
    clientId = 'mobile-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);
    await SecureStore.setItemAsync(CLIENT_ID_KEY, clientId);
  }
  
  return clientId;
};

export const getDeviceName = () => {
  return Device.modelName || `Mobile (${Platform.OS})`;
};
