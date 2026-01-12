import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Image, Modal } from 'react-native';
import { User } from '../types/api';
import { BASE_URL } from '../api/client';
import * as ImagePicker from 'expo-image-picker';
import Toast from 'react-native-toast-message';
import { useTheme } from '../context/ThemeContext';

interface Props {
  visible: boolean;
  onClose: () => void;
  user: User;
  onUpdate: (data: { name: string; password?: string; avatar?: any }) => Promise<void>;
}

export const UserProfile: React.FC<Props> = ({ visible, onClose, user, onUpdate }) => {
  const { colors } = useTheme();

  const getAvatarUrl = (url?: string) => {
    if (!url) return undefined;
    if (url.startsWith('http') || url.startsWith('data:')) return url;
    
    const cleanPath = url.startsWith('/') ? url.substring(1) : url;
    return `${BASE_URL}/${cleanPath}`;
  };

  const [name, setName] = useState(user.name || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatar, setAvatar] = useState(getAvatarUrl(user.avatarUrl || user.avatar));
  const [newAvatarFile, setNewAvatarFile] = useState<any>(null);

  // Update local state when user prop changes or modal opens
  useEffect(() => {
    if (visible && user) {
      setName(user.name || '');
      setAvatar(getAvatarUrl(user.avatarUrl || user.avatar));
      setPassword('');
      setConfirmPassword('');
      setNewAvatarFile(null);
    }
  }, [visible, user]);

  const handlePickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Toast.show({
        type: 'error',
        text1: 'Permiso requerido',
        text2: 'Se requiere permiso para acceder a la galería'
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setAvatar(asset.uri);
      
      // Prepare file object for upload
      const localUri = asset.uri;
      const filename = localUri.split('/').pop() || 'avatar.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image`;

      setNewAvatarFile({
        uri: localUri,
        name: filename,
        type: type,
      });
    }
  };

  const handleUpdate = async () => {
    if (password && password !== confirmPassword) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Las contraseñas no coinciden'
      });
      return;
    }
    
    // Pass the new file if selected
    await onUpdate({ 
      name, 
      password: password || undefined, 
      avatar: newAvatarFile 
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.text }]}>Datos del usuario</Text>
          
          <Text style={[styles.label, { color: colors.subtext }]}>Nombre</Text>
          <TextInput 
            style={[styles.input, { borderColor: colors.border, color: colors.text }]} 
            value={name} 
            onChangeText={setName} 
            placeholder="Nombre del usuario"
            placeholderTextColor={colors.subtext}
          />

          <Text style={[styles.label, { color: colors.subtext }]}>Contraseña</Text>
          <TextInput 
            style={[styles.input, { borderColor: colors.border, color: colors.text }]} 
            value={password} 
            onChangeText={setPassword} 
            placeholder="Nueva contraseña"
            placeholderTextColor={colors.subtext}
            secureTextEntry
          />
          
          <TextInput 
            style={[styles.input, { borderColor: colors.border, color: colors.text }]} 
            value={confirmPassword} 
            onChangeText={setConfirmPassword} 
            placeholder="Confirmar contraseña"
            placeholderTextColor={colors.subtext}
            secureTextEntry
          />

          <Text style={[styles.label, { color: colors.subtext }]}>Avatar</Text>
          <View style={styles.avatarContainer}>
            <Image 
              source={{ uri: avatar || 'https://via.placeholder.com/100' }} 
              style={[styles.avatar, { backgroundColor: colors.border }]} 
            />
            <TouchableOpacity style={[styles.fileButton, { borderColor: colors.border }]} onPress={handlePickImage}>
              <Text style={[styles.fileButtonText, { color: colors.text }]}>Elegir imagen</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.fileHint, { color: colors.subtext }]}>
            {newAvatarFile ? 'Imagen seleccionada' : 'Toca para cambiar imagen'}
          </Text>

          <View style={styles.footer}>
            <TouchableOpacity style={[styles.button, { borderColor: colors.border }]} onPress={handleUpdate}>
              <Text style={[styles.buttonText, { color: colors.text }]}>Actualizar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.cancelButton, { borderColor: colors.border }]} onPress={onClose}>
              <Text style={[styles.buttonText, styles.cancelButtonText, { color: colors.text }]}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '90%',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    color: '#333',
    marginBottom: 16,
    fontWeight: '400',
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    marginBottom: 10,
  },
  avatarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 16,
    backgroundColor: '#eee',
  },
  fileButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flex: 1,
    alignItems: 'center',
  },
  fileButtonText: {
    color: '#333',
  },
  fileHint: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    marginLeft: 76,
  },
  footer: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 12,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
  },
  buttonText: {
    fontSize: 16,
    color: '#333',
  },
  cancelButton: {
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    color: '#333',
  },
});
