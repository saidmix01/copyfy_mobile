import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import * as Sharing from 'expo-sharing';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { listFiles, downloadFile, deleteFile, FileItem } from '../api/files';
import { getClientId } from '../utils/device';
import AsyncStorage from '@react-native-async-storage/async-storage';

const getFileIcon = (fileName: string, mimeType?: string): string => {
  const extension = fileName.split('.').pop()?.toLowerCase();
  
  if (mimeType) {
    if (mimeType.includes('pdf')) return 'document-text';
    if (mimeType.includes('json')) return 'code-slash';
    if (mimeType.includes('text')) return 'document-text';
    if (mimeType.includes('javascript') || mimeType.includes('typescript')) return 'logo-javascript';
    if (mimeType.includes('xml')) return 'code';
    if (mimeType.includes('zip') || mimeType.includes('rar')) return 'archive';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'document';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return 'document';
  }
  
  switch (extension) {
    case 'pdf': return 'document-text';
    case 'txt': return 'document-text';
    case 'json': return 'code-slash';
    case 'js': case 'jsx': case 'ts': case 'tsx': return 'logo-javascript';
    case 'xml': return 'code';
    case 'csv': return 'document';
    case 'zip': case 'rar': case '7z': return 'archive';
    case 'doc': case 'docx': case 'xls': case 'xlsx': return 'document';
    default: return 'document';
  }
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function DocumentsScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const { data: filesData, isLoading, refetch, error } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      if (!isAuthenticated) throw new Error('Usuario no autenticado');
      
      const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
      const clientId = savedClientId || await getClientId();
      
      if (!clientId) throw new Error('No se pudo obtener el ID del dispositivo');
      
      const result = await listFiles({ clientId, limit: 100 });
      return result;
    },
    enabled: isAuthenticated,
    retry: 2,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteFile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      Toast.show({ type: 'success', text1: 'Eliminado', text2: 'Archivo eliminado correctamente' });
    },
    onError: (error: any) => {
      Toast.show({ type: 'error', text1: 'Error', text2: error?.message || 'No se pudo eliminar el archivo' });
    },
  });

  const handleDownload = async (file: FileItem) => {
    try {
      Toast.show({ type: 'info', text1: 'Descargando', text2: `Descargando ${file.originalName}...` });
      const localUri = await downloadFile(file.id);
      
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(localUri, {
          mimeType: file.mimeType,
          dialogTitle: file.originalName,
        });
      } else {
        Toast.show({ type: 'success', text1: 'Descargado', text2: `Archivo descargado: ${localUri}` });
      }
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Error', text2: error?.message || 'No se pudo descargar el archivo' });
    }
  };

  const handleDelete = (file: FileItem) => {
    Alert.alert(
      'Eliminar archivo',
      `¿Estás seguro de que quieres eliminar "${file.originalName}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => deleteMutation.mutate(file.id) },
      ]
    );
  };

  const renderItem = ({ item }: { item: FileItem }) => {
    const iconName = getFileIcon(item.originalName, item.mimeType);
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconContainer, { backgroundColor: colors.background }]}>
          <Ionicons name={iconName as any} size={28} color={colors.primary} />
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
          <TouchableOpacity onPress={() => handleDownload(item)} style={[styles.actionButton, { backgroundColor: colors.primary }]}>
            <Ionicons name="download-outline" size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item)} style={[styles.actionButton, { backgroundColor: '#ef4444' }]}>
            <Ionicons name="trash-outline" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={64} color={colors.subtext} />
        <Text style={[styles.emptyText, { color: colors.text }]}>Error al cargar documentos</Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext }]}>{errorMessage}</Text>
        <TouchableOpacity style={[styles.retryButton, { backgroundColor: colors.primary }]} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Cargando documentos...</Text>
      </View>
    );
  }

  const documents = filesData?.items || [];

  if (documents.length === 0) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Ionicons name="document-outline" size={64} color={colors.subtext} />
        <Text style={[styles.emptyText, { color: colors.text }]}>No hay documentos</Text>
        <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
          Los documentos subidos aparecerán aquí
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
        onRefresh={() => refetch()}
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
    fontSize: 15,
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
  },
  retryButton: {
    marginTop: 20,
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
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 3,
  },
  details: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
