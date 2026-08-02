import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, TextInput, FlatList, StyleSheet, TouchableOpacity, Image, ActivityIndicator, Text, Platform, AppState } from 'react-native';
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
import { listDevices, upsertDevice } from '../api/devices';
import { updateMe, getMe, updateAvatar } from '../api/users';
import { BASE_URL } from '../api/client';
import { ClipboardItem as ClipboardItemType, Device, User } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useRealtime } from '../context/RealtimeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getClientId, getDeviceName } from '../utils/device';
import { uriToBase64 } from '../utils/fileUtils';
import DocumentsScreen from './DocumentsScreen';

/**
 * Parse the clipboard API response handling various possible structures.
 * Backend returns: { success: true, data: { items: [...], favorites: [...], serverTime } }
 */
function parseItemsResponse(response: any): ClipboardItemType[] {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  
  // { data: { items: [...] } } — standard backend response after axios unwrap
  if (response.data?.items && Array.isArray(response.data.items)) {
    return response.data.items;
  }
  // { items: [...] } — already unwrapped one level
  if (response.items && Array.isArray(response.items)) {
    return response.items;
  }
  // { data: [...] } — flat array in data
  if (Array.isArray(response.data)) {
    return response.data;
  }
  return [];
}

export default function ClipboardScreen() {
  const { user, signOut } = useAuth();
  const { colors, isDarkMode } = useTheme();
  const { onClipboardChange, isConnected: realtimeConnected } = useRealtime();
  const insets = useSafeAreaInsets();
  
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'text' | 'image' | 'file' | 'favorites'>('all');
  const [items, setItems] = useState<ClipboardItemType[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Modals state
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [devicesVisible, setDevicesVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);

  // Refs for polling fallback
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    init();
  }, []);

  // --- Realtime listener: instant refresh when another device pushes a change ---
  useEffect(() => {
    const unsubscribe = onClipboardChange(() => {
      // Silent refresh — no loading spinner for realtime updates
      loadData(selectedDevice?.clientId);
    });
    return unsubscribe;
  }, [selectedDevice?.clientId, onClipboardChange]);

  // --- Polling fallback (10s in foreground, paused in background) ---
  // Only polls when realtime is NOT connected, to save battery/data.
  useEffect(() => {
    const startPolling = () => {
      stopPolling();
      if (!realtimeConnected) {
        pollingIntervalRef.current = setInterval(() => {
          loadData(selectedDevice?.clientId);
        }, 10000);
      }
    };

    const stopPolling = () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };

    const handleAppStateChange = (nextState: typeof AppState.currentState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        // App came to foreground — reload immediately + start polling if needed
        loadData(selectedDevice?.clientId);
        startPolling();
      } else if (nextState.match(/inactive|background/)) {
        // Going to background — stop polling to save battery
        stopPolling();
      }
      appStateRef.current = nextState;
    };

    // Start polling if app is in foreground and realtime is not connected
    if (appStateRef.current === 'active') {
      startPolling();
    }

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      stopPolling();
      subscription.remove();
    };
  }, [selectedDevice?.clientId, realtimeConnected]);

  const init = async () => {
    try {
      await registerDevice();
      loadUser();
      const devicesList = await fetchDevices();
      
      let targetClientId: string | undefined;
      const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
      const savedDevice = devicesList.find(d => d.clientId === savedClientId);
      
      if (savedDevice) {
        setSelectedDevice(savedDevice);
        targetClientId = savedDevice.clientId;
      } else if (devicesList.length > 0) {
        setSelectedDevice(devicesList[0]);
        targetClientId = devicesList[0].clientId;
      } else {
        targetClientId = await getClientId();
      }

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

  const fetchDevices = async (): Promise<Device[]> => {
    try {
      const response = await listDevices();
      let list: Device[] = [];
      if (Array.isArray(response)) {
        list = response;
      } else if (response && Array.isArray((response as any).data)) {
        list = (response as any).data;
      } else if (response && Array.isArray((response as any).items)) {
        list = (response as any).items;
      } else if (response && (response as any).data && Array.isArray((response as any).data.items)) {
        list = (response as any).data.items;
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
      let clientId = targetClientId;
      if (!clientId) {
        clientId = selectedDevice?.clientId || (devices.length > 0 ? devices[0].clientId : await getClientId());
      }

      // Also get the deviceId (backend Device.id) for filtering
      // The backend filters by deviceId first, then by clientId
      const device = devices.find(d => d.clientId === clientId);

      // Fetch last 30 days of items
      const sinceDate = new Date();
      sinceDate.setDate(sinceDate.getDate() - 30);
      sinceDate.setHours(0, 0, 0, 0);

      const response = await listClipboard({ 
        deviceId: device?.id,
        clientId: device ? undefined : clientId,
        since: sinceDate.toISOString()
      });
      
      // Parse response: backend returns { success, data: { items, favorites, serverTime } }
      const parsed = parseItemsResponse(response);
      setItems(parsed);
    } catch (error) {
      console.error('Error loading clipboard', error);
      Toast.show({ type: 'error', text1: 'Error', text2: 'No se pudo cargar el historial' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadUser = async () => {
    try {
      // getMe now returns User directly
      const userData = await getMe();
      setCurrentUser(userData);
    } catch (error) {
      console.error('Error loading user', error);
    }
  };

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(selectedDevice?.clientId);
  }, [selectedDevice]);

  const handleDelete = async (id: string) => {
    const originalItems = [...items];
    const itemToDelete = items.find(i => i.id === id);
    setItems(prev => prev.filter(item => item.id !== id));

    try {
      if (itemToDelete) {
        await deleteClipboardByValue({
          clientId: itemToDelete.clientId,
          value: itemToDelete.value
        });
      } else {
        await deleteClipboardItem(id);
      }
      const clientId = await getClientId();
      await syncClipboard({ clientId, changes: [] });
    } catch (error: any) {
      setItems(originalItems);
      const errorMessage = error.response?.data?.message || error.message || 'Error desconocido';
      Toast.show({ type: 'error', text1: 'Error', text2: `No se pudo eliminar: ${errorMessage}` });
    }
  };

  const handleToggleFavorite = async (item: ClipboardItemType) => {
    const newFavoriteStatus = !item.favorite;
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, favorite: newFavoriteStatus } : i));

    try {
      await updateClipboardItem(item.id, { favorite: newFavoriteStatus });
      const clientId = await getClientId();
      await syncClipboard({ clientId, changes: [] });
      await loadData();
    } catch (error) {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, favorite: !newFavoriteStatus } : i));
      Toast.show({ type: 'error', text1: 'Error', text2: 'No se pudo actualizar el estado de favorito' });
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
      await loadUser();
      Toast.show({ type: 'success', text1: 'Éxito', text2: 'Perfil actualizado correctamente' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'No se pudo actualizar el perfil' });
    }
  };

  const handleSync = async () => {
    try {
      const clientId = await getClientId();
      await syncClipboard({ clientId, changes: [] });
      await loadData();
      Toast.show({ type: 'success', text1: 'Sincronización', text2: 'Sincronización completada' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Falló la sincronización' });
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
        const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
        const clientId = selectedDevice?.clientId || savedClientId || await getClientId();

        const manipulated = await manipulateAsync(
          asset.uri,
          [{ resize: { width: 1080 } }],
          { compress: 0.7, format: SaveFormat.JPEG }
        );

        const base64 = await uriToBase64(manipulated.uri);
        const value = `data:image/jpeg;base64,${base64}`;

        await createClipboardItem({ type: 'image', value, clientId });
        await loadData(clientId);
        Toast.show({ type: 'success', text1: 'Imagen subida', text2: 'La imagen se ha guardado correctamente' });
      }
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'No se pudo subir la imagen' });
    } finally {
      setLoading(false);
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFabOpen(false);
        setLoading(true);

        const asset = result.assets[0];
        const clientId = selectedDevice?.clientId || await getClientId();

        await uploadFile({
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream'
        }, clientId);

        await loadData(clientId);
        Toast.show({ type: 'success', text1: 'Documento subido', text2: 'El documento se ha guardado correctamente' });
      }
    } catch (error: any) {
      let message = 'No se pudo subir el documento';
      if (error.response?.status === 413) {
        message = 'El archivo es demasiado grande para el servidor';
      } else if (error.response?.data?.message) {
        message = error.response.data.message;
      }
      Toast.show({ type: 'error', text1: 'Error', text2: message });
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
    const cleanPath = url.startsWith('/') ? url.substring(1) : url;
    return `${BASE_URL}/${cleanPath}`;
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons 
        name={filter === 'favorites' ? 'star-outline' : filter === 'image' ? 'image-outline' : 'clipboard-outline'} 
        size={64} 
        color={colors.subtext} 
      />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        {filter === 'favorites' ? 'Sin favoritos' :
         filter === 'image' ? 'Sin imágenes' :
         filter === 'text' ? 'Sin textos' :
         'El historial está vacío'}
      </Text>
      <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
        {filter === 'favorites' ? 'Marca elementos como favoritos para verlos aquí' :
         'Los elementos copiados aparecerán aquí'}
      </Text>
    </View>
  );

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
        <View style={[styles.filterContainer, { backgroundColor: colors.background }]}>
          <FilterTab label="Todo" icon="grid-outline" active={filter === 'all'} onPress={() => setFilter('all')} colors={colors} />
          <FilterTab label="Texto" icon="text-outline" active={filter === 'text'} onPress={() => setFilter('text')} colors={colors} />
          <FilterTab label="Imagen" icon="image-outline" active={filter === 'image'} onPress={() => setFilter('image')} colors={colors} />
          <FilterTab label="Docs" icon="document-text-outline" active={filter === 'file'} onPress={() => setFilter('file')} colors={colors} />
          <FilterTab label="Favs" icon="star" active={filter === 'favorites'} onPress={() => setFilter('favorites')} colors={colors} />
        </View>
  
        {filter === 'file' ? (
          <DocumentsScreen key="documents-screen" />
        ) : (
          <>
            <View style={[styles.searchContainer, { backgroundColor: colors.background }]}>
              <View style={[styles.searchInputWrapper, { backgroundColor: colors.card }]}>
                <Ionicons name="search-outline" size={18} color={colors.subtext} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Buscar en el historial..."
                  value={search}
                  onChangeText={setSearch}
                  placeholderTextColor={colors.subtext}
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Ionicons name="close-circle" size={18} color={colors.subtext} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
      
            {loading && !refreshing ? (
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
                contentContainerStyle={[styles.listContent, filteredItems.length === 0 && styles.listContentEmpty]}
                ListEmptyComponent={renderEmptyState}
                onRefresh={handleRefresh}
                refreshing={refreshing}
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
          await AsyncStorage.setItem('selected_device_id', device.id);
          loadData(device.clientId);
          Toast.show({ type: 'info', text1: 'Dispositivo cambiado', text2: `Ahora viendo historial de: ${device.name}` });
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

      {/* FAB Menu */}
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

const FilterTab = ({ label, icon, active, onPress, colors }: { label: string; icon: any; active: boolean; onPress: () => void; colors: any }) => (
  <TouchableOpacity 
    style={[
      styles.filterTab, 
      { backgroundColor: colors.card, borderColor: colors.border },
      active && { borderColor: colors.primary, backgroundColor: colors.background }
    ]} 
    onPress={onPress}
  >
    <Ionicons name={icon} size={18} color={active ? colors.primary : colors.subtext} />
    <Text style={[styles.filterTabText, { color: colors.subtext }, active && { color: colors.primary, fontWeight: '600' }]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  safeArea: {
    zIndex: 10,
  },
  contentContainer: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  listContentEmpty: {
    flex: 1,
  },
  loader: {
    marginTop: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appLogo: {
    width: 30,
    height: 30,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerButton: {
    padding: 4,
  },
  headerAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 3,
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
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
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 5,
    gap: 8,
  },
  fabMenuItemText: {
    fontWeight: '600',
    fontSize: 14,
  },
});
