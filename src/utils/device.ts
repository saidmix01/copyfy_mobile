import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

const CLIENT_ID_KEY = 'client_id';
const DEVICE_NAME_KEY = 'device_name';

export const getClientId = async (): Promise<string> => {
  let clientId = await SecureStore.getItemAsync(CLIENT_ID_KEY);
  
  if (!clientId) {
    // Generate a simple unique ID
    clientId = 'mobile-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);
    await SecureStore.setItemAsync(CLIENT_ID_KEY, clientId);
  }
  
  return clientId;
};

export const getDeviceName = async (): Promise<string> => {
  let deviceName = await SecureStore.getItemAsync(DEVICE_NAME_KEY);

  if (!deviceName) {
    deviceName = Device.modelName || `Mobile (${Platform.OS})`;
    await SecureStore.setItemAsync(DEVICE_NAME_KEY, deviceName);
  }

  return deviceName;
};
