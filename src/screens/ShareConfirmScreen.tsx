import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { RootStackParamList } from '../types';
import { useTheme } from '../context/ThemeContext';
import { createClipboardItem } from '../api/clipboard';
import { uploadFile } from '../api/files';
import { getClientId } from '../utils/device';
import { uriToBase64 } from '../utils/fileUtils';
import { Ionicons } from '@expo/vector-icons';

let useShareIntentContext: () => { resetShareIntent: () => void };
useShareIntentContext = () => ({ resetShareIntent: () => {} });

type Props = NativeStackScreenProps<RootStackParamList, 'ShareConfirm'>;

export default function ShareConfirmScreen({ route, navigation }: Props) {
  const { content } = route.params;
  const { resetShareIntent } = useShareIntentContext();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setLoading(true);
    try {
      const savedClientId = await AsyncStorage.getItem('selected_device_client_id');
      const clientId = savedClientId || await getClientId();
      
      if (content.type === 'text' && content.text) {
        await createClipboardItem({
          type: 'text',
          value: content.text,
          clientId
        });
      } else if (content.type === 'url' && content.webUrl) {
         await createClipboardItem({
          type: 'text', // Backend currently treats URLs as text, or we could add 'url' type if supported
          value: content.webUrl,
          clientId
        });
      } else if (content.type === 'file' && content.files) {
        for (const file of content.files) {
          const isImage = file.mimeType?.startsWith('image/');
          
          // Ensure URI is valid for FileSystem and FormData
          const safeUri = (file.path.startsWith('file://') || file.path.startsWith('content://'))
            ? file.path
            : `file://${file.path}`;

          if (isImage) {
            // Handle image: Convert to Base64 and send as 'image' type
            try {
              // Compress and resize image to avoid OOM
              const manipulated = await manipulateAsync(
                safeUri,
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
            } catch (err) {
              console.error('Error processing image:', err);
              throw new Error('Failed to process image');
            }
          } else {
            // Handle other files: Use uploadFile like in ClipboardScreen
            await uploadFile({
              uri: safeUri,
              name: file.fileName || `shared_file_${Date.now()}`,
              type: file.mimeType || 'application/octet-stream'
            }, clientId);
          }
        }
      }
      
      // Success
      resetShareIntent();
      navigation.replace('Main');
    } catch (error: any) {
      console.error('Error saving shared content:', error);
      
      let message = error instanceof Error ? error.message : 'Failed to save content';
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
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    resetShareIntent();
    navigation.replace('Main');
  };

  return (
    <View style={styles.overlay}>
      <View style={[styles.modalContainer, { backgroundColor: colors.card }]}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Save to Copyfy?</Text>
        </View>
        
        <ScrollView style={styles.content}>
          {content.type === 'text' && (
            <Text style={[styles.text, { color: colors.text }]}>{content.text}</Text>
          )}
          {content.type === 'url' && (
             <Text style={[styles.text, { color: colors.primary }]}>{content.webUrl}</Text>
          )}
          {content.type === 'file' && content.files?.map((file, index) => (
            <View key={index} style={[styles.fileItem, { borderColor: colors.border }]}>
               <Ionicons name={file.mimeType?.startsWith('image/') ? "image-outline" : "document-outline"} size={24} color={colors.text} />
               <Text style={[styles.fileName, { color: colors.text }]}>{file.fileName || 'Sin nombre'}</Text>
               <Text style={[styles.fileSize, { color: colors.subtext }]}>
                  {file.size ? (file.size / 1024 > 1024 ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : `${(file.size / 1024).toFixed(2)} KB`) : ''}
               </Text>
            </View>
          ))}
        </ScrollView>
        
        <View style={styles.footer}>
          {errorMsg && (
            <Text style={{ color: 'red', marginBottom: 10, textAlign: 'center' }}>
              {errorMsg}
            </Text>
          )}
          <TouchableOpacity 
            style={[styles.button, styles.cancelButton, { borderColor: colors.border }]} 
            onPress={handleCancel}
            disabled={loading}
          >
            <Text style={[styles.buttonText, { color: colors.text }]}>Cancel</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.button, styles.saveButton, { backgroundColor: colors.primary }]} 
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
               <ActivityIndicator color="#fff" />
            ) : (
               <Text style={[styles.buttonText, { color: '#fff' }]}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  header: {
    marginBottom: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    maxHeight: 300,
  },
  text: {
    fontSize: 16,
    lineHeight: 24,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 10,
  },
  fileName: {
    marginLeft: 10,
    flex: 1,
    fontSize: 14,
  },
  fileSize: {
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 5,
  },
  cancelButton: {
    borderWidth: 1,
  },
  saveButton: {
    
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
