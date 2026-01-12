import React, { useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { listFiles, downloadFile, deleteFile, FileItem } from '../api/files';
import { getClientId } from '../utils/device';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Get file icon name based on file extension or mimeType
 */
const getFileIcon = (fileName: string, mimeType?: string): string => {
  const extension = fileName.split('.').pop()?.toLowerCase();
  
  // Check mimeType first
  if (mimeType) {
    if (mimeType.includes('pdf')) return 'document-text';
    if (mimeType.includes('json')) return 'code-slash';
    if (mimeType.includes('text')) return 'document-text';
    if (mimeType.includes('javascript') || mimeType.includes('typescript')) return 'logo-javascript';
    if (mimeType.includes('xml')) return 'code';
    if (mimeType.includes('csv')) return 'document';
    if (mimeType.includes('zip') || mimeType.includes('rar')) return 'archive';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'document';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return 'document';
  }
  
  // Check extension
  switch (extension) {
    case 'pdf':
      return 'document-text';
    case 'txt':
      return 'document-text';
    case 'json':
      return 'code-slash';
    case 'js':
    case 'jsx':
      return 'logo-javascript';
    case 'ts':
    case 'tsx':
      return 'logo-javascript';
    case 'xml':
      return 'code';
    case 'csv':
      return 'document';
    case 'zip':
    case 'rar':
    case '7z':
      return 'archive';
    case 'doc':
    case 'docx':
      return 'document';
    case 'xls':
    case 'xlsx':
      return 'document';
    default:
      return 'document';
  }
};

/**
 * Format file size
 */
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function DocumentsScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const { data: filesData, isLoading, refetch, error, isFetching, status } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      console.log('[DocumentsScreen] ========== QUERY EXECUTING ==========');
      console.log('[DocumentsScreen] queryFn executing...');
      console.log('[DocumentsScreen] isAuthenticated:', isAuthenticated);
      
      if (!isAuthenticated) {
        console.error('[DocumentsScreen] User not authenticated, throwing error');
        throw new Error('Usuario no autenticado');
      }
      
      // Get clientId: prefer saved from AsyncStorage, then generate new one
      const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
      const clientId = savedClientId || await getClientId();
      
      console.log('[DocumentsScreen] ClientId obtained:', clientId);
      
      if (!clientId) {
        console.error('[DocumentsScreen] Could not get clientId');
        throw new Error('No se pudo obtener el ID del dispositivo');
      }
      
      console.log('[DocumentsScreen] Fetching files with clientId:', clientId);
      try {
        const result = await listFiles({ clientId, limit: 100 });
        console.log('[DocumentsScreen] ========== QUERY SUCCESS ==========');
        console.log('[DocumentsScreen] Files fetched successfully. Count:', result.items?.length || 0);
        console.log('[DocumentsScreen] Full response:', JSON.stringify(result, null, 2));
        return result;
      } catch (err: any) {
        console.error('[DocumentsScreen] ========== QUERY ERROR ==========');
        console.error('[DocumentsScreen] Error in listFiles:', err);
        console.error('[DocumentsScreen] Error message:', err?.message);
        console.error('[DocumentsScreen] Error response:', err?.response?.data);
        console.error('[DocumentsScreen] Error status:', err?.response?.status);
        throw err;
      }
    },
    enabled: isAuthenticated, // Enable query when authenticated
    retry: 2,
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: false, // Don't refetch on window focus
  });

  // Refetch when component mounts or when filter changes to show this screen
  useEffect(() => {
    console.log('[DocumentsScreen] Component mounted/visible');
    console.log('[DocumentsScreen] isAuthenticated:', isAuthenticated);
    console.log('[DocumentsScreen] Query status:', status);
    
    if (isAuthenticated) {
      console.log('[DocumentsScreen] Component is visible and authenticated, triggering refetch...');
      // Always refetch when component becomes visible to get latest data
      refetch();
    } else {
      console.log('[DocumentsScreen] Not authenticated, skipping refetch');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps: only run when component mounts/becomes visible

  // Log query status changes
  useEffect(() => {
    console.log('[DocumentsScreen] Query status changed:', {
      status,
      isLoading,
      isFetching,
      hasError: !!error,
      hasData: !!filesData,
      itemsCount: filesData?.items?.length || 0
    });
  }, [status, isLoading, isFetching, error, filesData]);

  const deleteMutation = useMutation({
    mutationFn: deleteFile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      Toast.show({
        type: 'success',
        text1: 'Eliminado',
        text2: 'Archivo eliminado correctamente'
      });
    },
    onError: (error: any) => {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error?.message || 'No se pudo eliminar el archivo'
      });
    },
  });

  const handleDownload = async (file: FileItem) => {
    try {
      Toast.show({
        type: 'info',
        text1: 'Descargando',
        text2: `Descargando ${file.originalName}...`
      });

      const localUri = await downloadFile(file.id);
      
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(localUri, {
          mimeType: file.mimeType,
          dialogTitle: file.originalName,
        });
      } else {
        Toast.show({
          type: 'success',
          text1: 'Descargado',
          text2: `Archivo descargado: ${localUri}`
        });
      }
    } catch (error: any) {
      console.error('Download error:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error?.message || 'No se pudo descargar el archivo'
      });
    }
  };

  const handleDelete = (file: FileItem) => {
    Alert.alert(
      'Eliminar archivo',
      `¿Estás seguro de que quieres eliminar "${file.originalName}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => deleteMutation.mutate(file.id),
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: FileItem }) => {
    const iconName = getFileIcon(item.originalName, item.mimeType);
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.iconContainer}>
          <Ionicons name={iconName as any} size={32} color={colors.primary} />
        </View>
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {item.originalName}
          </Text>
          <Text style={[styles.details, { color: colors.subtext }]}>
            {formatFileSize(item.size)} • {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            onPress={() => handleDownload(item)}
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="download-outline" size={20} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDelete(item)}
            style={[styles.actionButton, { backgroundColor: '#ff3b30' }]}
          >
            <Ionicons name="trash-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Debug logging
  useEffect(() => {
    console.log('========================================');
    console.log('[DocumentsScreen] Component state updated');
    console.log('[DocumentsScreen] isAuthenticated:', isAuthenticated);
    console.log('[DocumentsScreen] isLoading:', isLoading);
    console.log('[DocumentsScreen] isFetching:', isFetching);
    console.log('[DocumentsScreen] hasError:', !!error);
    console.log('[DocumentsScreen] error:', error);
    console.log('[DocumentsScreen] hasFilesData:', !!filesData);
    console.log('[DocumentsScreen] filesData:', filesData ? JSON.stringify(filesData, null, 2) : 'null');
    console.log('[DocumentsScreen] documents count:', filesData?.items?.length || 0);
    console.log('========================================');
  }, [isAuthenticated, isLoading, isFetching, error, filesData]);

  // Show error if query failed
  if (error) {
    console.error('[DocumentsScreen] Error loading documents:', error);
    const errorMessage = error instanceof Error 
      ? error.message 
      : (error as any)?.response?.data?.message || (error as any)?.message || 'Error desconocido';
    
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={64} color={colors.subtext} />
        <Text style={[styles.emptyText, { color: colors.text }]}>Error al cargar documentos</Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
          {errorMessage}
        </Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext, fontSize: 10, marginTop: 8 }]}>
          Estado: {isAuthenticated ? 'Autenticado' : 'No autenticado'}
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: colors.primary }]}
          onPress={() => {
            console.log('[DocumentsScreen] Retrying fetch...');
            refetch();
          }}
        >
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading || isFetching) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>Cargando documentos...</Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext, fontSize: 12, marginTop: 8 }]}>
          {isAuthenticated ? 'Buscando archivos...' : 'Esperando autenticación...'}
        </Text>
      </View>
    );
  }

  const documents = filesData?.items || [];

  if (documents.length === 0) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Ionicons name="document-outline" size={64} color={colors.subtext} />
        <Text style={[styles.emptyText, { color: colors.subtext }]}>No hay documentos</Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
          Los documentos copiados aparecerán aquí
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={documents}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        onRefresh={refetch}
        refreshing={isLoading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  list: {
    padding: 16,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  iconContainer: {
    marginRight: 12,
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  details: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
