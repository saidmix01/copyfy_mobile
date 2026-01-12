import React, { useState, useEffect } from 'react';
import { View, TextInput, FlatList, StyleSheet, TouchableOpacity, Image, ActivityIndicator, Text, Platform, StatusBar } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import Toast from 'react-native-toast-message';
import { ClipboardItem } from '../components/ClipboardItem';
import { SettingsMenu } from '../components/SettingsMenu';
import { DeviceSelector } from '../components/DeviceSelector';
import { UserProfile } from '../components/UserProfile';
import { listClipboard, deleteClipboardItem, updateClipboardItem, syncClipboard, deleteClipboardByValue, createClipboardItem } from '../api/clipboard';
import { uploadFile } from '../api/files';
import { listDevices } from '../api/devices';
import { updateMe, getMe, updateAvatar } from '../api/users';
import { BASE_URL } from '../api/client';
import { ClipboardItem as ClipboardItemType, Device, User } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getClientId, getDeviceName } from '../utils/device';
import { upsertDevice } from '../api/devices';
import { uriToBase64 } from '../utils/fileUtils';
import DocumentsScreen from './DocumentsScreen';

export default function ClipboardScreen() {
  const { user, signOut } = useAuth();
  const { colors, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'text' | 'image' | 'file' | 'favorites'>('all');
  const [items, setItems] = useState<ClipboardItemType[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Modals state
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [devicesVisible, setDevicesVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);

  // Data fetching
  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    try {
      // 1. Register current device
      await registerDevice();
      
      // 2. Load User
      loadUser();

      // 3. Load Devices
      const devicesList = await fetchDevices();
      
      // 4. Select default device (saved or first one)
      let targetClientId: string | undefined;

      const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
      const savedDevice = devicesList.find(d => d.clientId === savedClientId);
      
      if (savedDevice) {
        setSelectedDevice(savedDevice);
        targetClientId = savedDevice.clientId;
        console.log('Restored saved device:', savedDevice.name, targetClientId);
      } else if (devicesList && devicesList.length > 0) {
        setSelectedDevice(devicesList[0]);
        targetClientId = devicesList[0].clientId;
        console.log('Selected default device:', devicesList[0].name, targetClientId);
      } else {
        targetClientId = await getClientId();
      }

      // 5. Load Data for target device
      if (targetClientId) {
        loadData(targetClientId);
      }

    } catch (error) {
      console.error('Initialization error', error);
    }
  };

  const registerDevice = async () => {
    try {
      const clientId = await getClientId();
      const deviceName = await getDeviceName();
      
      await upsertDevice({
        clientId,
        name: deviceName,
        metadata: { os: Platform.OS }
      });
    } catch (error) {
      console.error('Error registering device', error);
    }
  };

  const fetchDevices = async () => {
    try {
      const response = await listDevices();
      console.log('Devices response:', JSON.stringify(response));
      
      let list: Device[] = [];
      if (Array.isArray(response)) {
        list = response;
      } else if (response && Array.isArray(response.data)) {
        list = response.data;
      } else if (response && Array.isArray(response.items)) {
        list = response.items;
      } else if (response && response.data && Array.isArray(response.data.items)) {
        list = response.data.items;
      }
      
      setDevices(list);
      return list;
    } catch (error) {
      console.error('Error loading devices', error);
      return [];
    }
  };

  const loadData = async (targetClientId?: string) => {
    setLoading(true);
    try {
      // Prioritize explicit target, then selected device, then current device.
      // NOTE: User requested to prioritize list devices over current device if available.
      let clientId = targetClientId;

      if (!clientId) {
        if (selectedDevice) {
          clientId = selectedDevice.clientId;
        } else if (devices.length > 0) {
           // Fallback: Pick first from list if no specific selection but list exists
           clientId = devices[0].clientId;
           setSelectedDevice(devices[0]);
        } else {
           clientId = await getClientId();
        }
      }

      console.log('Fetching clipboard items for client:', clientId);
      
      // Load history for the current month
      const sinceDate = new Date();
      sinceDate.setDate(1); // First day of current month
      sinceDate.setHours(0, 0, 0, 0);

      const response = await listClipboard({ 
        clientId: clientId,
        since: sinceDate.toISOString()
      });
      console.log('Clipboard response:', JSON.stringify(response));
      
      if (Array.isArray(response)) {
        setItems(response);
      } else if (response && Array.isArray(response.data)) {
        setItems(response.data);
      } else if (response && Array.isArray(response.items)) {
         setItems(response.items);
      } else if (response && response.data && Array.isArray(response.data.items)) {
         // This matches the structure: { success: true, data: { items: [...] } }
         setItems(response.data.items);
      } else {
        console.warn('Unexpected clipboard response structure:', response);
        setItems([]);
      }
    } catch (error) {
      console.error('Error loading clipboard', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'No se pudo cargar el historial'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadDevices = async () => {
    // Legacy wrapper if needed, or remove it. 
    // fetchDevices is now the main one.
    await fetchDevices();
  };

  const loadUser = async () => {
    try {
      const response = await getMe();
      console.log('User loaded raw:', JSON.stringify(response));
      
      let userData = null;
      
      // Handle various response structures
      if (response.data) {
        userData = response.data;
      } else if ((response as any).user) {
        userData = (response as any).user;
      } else {
        userData = response;
      }
      
      // Check if user is nested inside data (e.g. data.user)
      if (userData && (userData as any).user) {
        userData = (userData as any).user;
      }
      
      console.log('User loaded processed:', JSON.stringify(userData));
      setCurrentUser(userData);
    } catch (error) {
      console.error('Error loading user', error);
    }
  };

  // Actions
  const handleDelete = async (id: string) => {
    // 1. Optimistic update: Remove immediately from UI
    const originalItems = [...items];
    const itemToDelete = items.find(i => i.id === id);
    setItems(prev => prev.filter(item => item.id !== id));

    // 2. Perform deletion in background
    const performDelete = async () => {
      try {
        if (itemToDelete) {
          console.log('Deleting clipboard item with data:', JSON.stringify({
            clientId: itemToDelete.clientId,
            value: itemToDelete.value
          }));

          await deleteClipboardByValue({
            clientId: itemToDelete.clientId,
            value: itemToDelete.value
          });
        } else {
          // Fallback to ID if item not found locally (shouldn't happen)
          await deleteClipboardItem(id);
        }
        
        // 3. Success: Do nothing (item already removed), maybe sync silently if needed
        const clientId = await getClientId();
        await syncClipboard({ clientId, changes: [] });
        // NOTE: We do NOT call loadData() here as requested
        
      } catch (error: any) {
        console.error('Error deleting item', error);
        // 4. Error: Revert changes
        setItems(originalItems);
        
        const errorMessage = error.response?.data?.message || error.message || 'Error desconocido';
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: `No se pudo eliminar: ${errorMessage}`
        });
      }
    };

    // Fire and forget (but catch errors inside)
    performDelete();
  };

  const handleToggleFavorite = async (item: ClipboardItemType) => {
    // Optimistic update
    const newFavoriteStatus = !item.favorite;
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, favorite: newFavoriteStatus } : i));

    try {
      await updateClipboardItem(item.id, { favorite: newFavoriteStatus });
      
      // Sync and reload as requested
      const clientId = await getClientId();
      await syncClipboard({ clientId, changes: [] });
      await loadData();
    } catch (error) {
      console.error('Error updating favorite', error);
      // Revert changes on error
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, favorite: !newFavoriteStatus } : i));
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'No se pudo actualizar el estado de favorito'
      });
    }
  };

  const handleUpdateUser = async (data: { name: string; password?: string; avatar?: any }) => {
    try {
      if (data.name !== currentUser?.name) {
        await updateMe({ name: data.name });
      }
      
      if (data.avatar && data.avatar.uri) {
        await updateAvatar(data.avatar);
      }
      
      // Reload user data
      await loadUser();
      Toast.show({
        type: 'success',
        text1: 'Éxito',
        text2: 'Perfil actualizado correctamente'
      });
    } catch (error) {
      console.error('Update user error:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'No se pudo actualizar el perfil'
      });
    }
  };

  const handleSync = async () => {
    try {
        const clientId = await getClientId();
        console.log('Syncing for client:', clientId);
        // Implement sync logic
        await syncClipboard({ 
           clientId, 
           changes: [] 
        });
        await loadData();
        Toast.show({
          type: 'success',
          text1: 'Sincronización',
          text2: 'Sincronización completada'
        });
    } catch (error) {
        console.error('Sync error:', error);
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: 'Falló la sincronización'
        });
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFabOpen(false);
        setLoading(true);
        
        const asset = result.assets[0];
        
        // Prioritize selected device, then saved preference, then local device
        const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
        const clientId = selectedDevice?.clientId || savedClientId || await getClientId();

        // Compress and resize image to avoid OOM
        const manipulated = await manipulateAsync(
          asset.uri,
          [{ resize: { width: 1080 } }],
          { compress: 0.7, format: SaveFormat.JPEG }
        );

        const base64 = await uriToBase64(manipulated.uri);
        const mimeType = 'image/jpeg';
        const value = `data:${mimeType};base64,${base64}`;

        await createClipboardItem({
            type: 'image',
            value: value,
            clientId
        });

        await loadData(clientId);
        Toast.show({
            type: 'success',
            text1: 'Imagen subida',
            text2: 'La imagen se ha guardado correctamente'
        });
      }
    } catch (error) {
      console.error('Error uploading image', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'No se pudo subir la imagen'
      });
    } finally {
        setLoading(false);
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], // Allow text and docs
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFabOpen(false);
        setLoading(true);

        const asset = result.assets[0];
        const clientId = selectedDevice?.clientId || await getClientId();
        
        console.log('Uploading document:', asset.name, asset.uri, asset.mimeType);

        await uploadFile({
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream'
        }, clientId);

        // Refresh list
        await loadData(clientId);
        
        Toast.show({
            type: 'success',
            text1: 'Documento subido',
            text2: 'El documento se ha guardado correctamente'
        });
      }
    } catch (error: any) {
        console.error('Error uploading document', error);
        
        let message = 'No se pudo subir el documento';
        if (error.response?.status === 413) {
            message = 'El archivo es demasiado grande para el servidor';
        } else if (error.response?.data?.message) {
            message = error.response.data.message;
        }

        Toast.show({
            type: 'error',
            text1: 'Error',
            text2: message
        });
    } finally {
        setLoading(false);
    }
  };

  const filteredItems = items.filter(item => {
    const itemValue = item.value || '';
    const matchesSearch = itemValue.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = 
      filter === 'all' ? true :
      filter === 'favorites' ? (item.favorite === true) :
      filter === 'text' ? item.type === 'text' :
      filter === 'image' ? item.type === 'image' : true;
    
    return matchesSearch && matchesFilter;
  });

  const getAvatarUrl = (url?: string) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    
    // The API returns "/uploads/..." so we just need to append it to BASE_URL
    // We remove the leading slash from the path if BASE_URL ends with one, or handle concatenation safely
    const cleanPath = url.startsWith('/') ? url.substring(1) : url;
    
    // Ensure we don't double the 'uploads' part if it's already there (though the API seems consistent)
    // But based on the JSON: "/uploads/..." is exactly what we get.
    
    return `${BASE_URL}/${cleanPath}`;
  };

  return (
    <View style={[styles.mainContainer, { backgroundColor: colors.background }]}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.card }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={styles.titleContainer}>
            <Image source={require('../../assets/icon.png')} style={styles.appLogo} />
            <Text style={[styles.headerTitle, { color: colors.text }]}>CopyFy++</Text>
          </View>
          <View style={styles.headerActions}>
             <TouchableOpacity style={styles.headerButton} onPress={() => setSettingsVisible(true)}>
              <Ionicons name="settings-outline" size={24} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerButton} onPress={() => setProfileVisible(true)}>
              {(currentUser?.avatarUrl || currentUser?.avatar) ? (
                 <Image 
                   source={{ uri: getAvatarUrl(currentUser.avatarUrl || currentUser.avatar) || undefined }} 
                   style={styles.headerAvatar}
                   onError={(e) => console.log('Avatar load error:', e.nativeEvent.error)}
                 />
              ) : (
                 <Ionicons name="person-circle-outline" size={28} color={colors.text} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <View style={[styles.contentContainer, { backgroundColor: colors.background }]}>
        {/* Filters */}
        <View style={styles.filterContainer}>
          <FilterTab 
            label="Todo" 
            icon="grid-outline" 
            active={filter === 'all'} 
            onPress={() => setFilter('all')} 
            colors={colors}
          />
          <FilterTab 
            label="Texto" 
            icon="text-outline" 
            active={filter === 'text'} 
            onPress={() => setFilter('text')} 
            colors={colors}
          />
          <FilterTab 
            label="Imagen" 
            icon="image-outline" 
            active={filter === 'image'} 
            onPress={() => setFilter('image')} 
            colors={colors}
          />
          <FilterTab 
            label="Docs" 
            icon="document-text-outline" 
            active={filter === 'file'} 
            onPress={() => setFilter('file')} 
            colors={colors}
          />
          <FilterTab 
            label="Favoritos" 
            icon="star" 
            active={filter === 'favorites'} 
            onPress={() => setFilter('favorites')} 
            color={filter === 'favorites' ? '#FFD700' : undefined}
            colors={colors}
          />
        </View>
  
        {/* Show DocumentsScreen when filter is 'file' */}
        {filter === 'file' ? (
          <DocumentsScreen key="documents-screen" />
        ) : (
          <>
            <View style={[styles.searchContainer, { backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.searchInput, { backgroundColor: colors.card, color: colors.text }]}
                placeholder="Buscar en el historial..."
                value={search}
                onChangeText={setSearch}
                placeholderTextColor={colors.subtext}
              />
            </View>
      
            {loading ? (
              <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
            ) : (
              <FlatList
                data={filteredItems}
                renderItem={({ item }) => (
                  <ClipboardItem 
                    item={item} 
                    onDelete={handleDelete}
                    onToggleFavorite={handleToggleFavorite}
                  />
                )}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
              />
            )}
          </>
        )}
      </View>

      {/* Modals */}
      <SettingsMenu 
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onSync={handleSync}
        onChangeDevice={() => setDevicesVisible(true)}
        onClearHistory={() => {}}
        onAbout={() => {}}
        onLogout={signOut}
      />

      <DeviceSelector
        visible={devicesVisible}
        onClose={() => setDevicesVisible(false)}
        devices={devices}
        currentDeviceId={selectedDevice?.id}
        onSelect={async (device) => {
           setSelectedDevice(device);
           await AsyncStorage.setItem('selected_device_client_id', device.clientId);
           loadData(device.clientId);
           Toast.show({
             type: 'info',
             text1: 'Dispositivo cambiado',
             text2: `Ahora viendo historial de: ${device.name}`
           });
        }}
      />

      {currentUser && (
        <UserProfile
          visible={profileVisible}
          onClose={() => setProfileVisible(false)}
          user={currentUser}
          onUpdate={handleUpdateUser}
        />
      )}

      {/* Floating Action Button */}
      {fabOpen && (
        <View style={[styles.fabMenuContainer, { bottom: 90 + insets.bottom }]}>
           <TouchableOpacity style={[styles.fabMenuItem, { backgroundColor: colors.card }]} onPress={handlePickDocument}>
             <Ionicons name="document-text-outline" size={24} color={colors.text} />
             <Text style={[styles.fabMenuItemText, { color: colors.text }]}>Subir documento</Text>
           </TouchableOpacity>
           <TouchableOpacity style={[styles.fabMenuItem, { backgroundColor: colors.card }]} onPress={handlePickImage}>
             <Ionicons name="image-outline" size={24} color={colors.text} />
             <Text style={[styles.fabMenuItemText, { color: colors.text }]}>Subir imagen</Text>
           </TouchableOpacity>
        </View>
      )}
      
      <TouchableOpacity 
        style={[styles.fab, { backgroundColor: colors.primary, bottom: 20 + insets.bottom }]} 
        onPress={() => setFabOpen(!fabOpen)}
        activeOpacity={0.8}
      >
        <Ionicons name={fabOpen ? "close" : "add"} size={32} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: 'white',
  },
  safeArea: {
    backgroundColor: 'white',
    zIndex: 10,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  searchContainer: {
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  searchInput: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  listContent: {
    padding: 16,
    paddingBottom: 20,
  },
  loader: {
    marginTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  headerButton: {
    padding: 5,
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: 'white',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    gap: 4,
  },
  filterTabActive: {
    borderColor: '#007AFF',
    backgroundColor: '#F0F8FF',
  },
  filterTabText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  filterTabTextActive: {
    color: '#007AFF',
    fontWeight: 'bold',
  },
  fab: {
    position: 'absolute',
    left: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 10,
    zIndex: 9999,
  },
  fabMenuContainer: {
    position: 'absolute',
    left: 20,
    gap: 12,
    zIndex: 9998,
    elevation: 10,
  },
  fabMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 5,
    gap: 8,
  },
  fabMenuItemText: {
    fontWeight: '600',
    fontSize: 14,
  },
});

const FilterTab = ({ label, icon, active, onPress, color, colors }: { label: string, icon: any, active: boolean, onPress: () => void, color?: string, colors: any }) => (
  <TouchableOpacity 
    style={[
      styles.filterTab, 
      { backgroundColor: colors.card, borderColor: colors.border },
      active && { borderColor: colors.primary, backgroundColor: colors.background }
    ]} 
    onPress={onPress}
  >
    <Ionicons name={icon} size={20} color={active ? colors.primary : (color || colors.subtext)} />
    <Text style={[styles.filterTabText, { color: colors.subtext }, active && { color: colors.primary, fontWeight: 'bold' }]}>{label}</Text>
  </TouchableOpacity>
);
