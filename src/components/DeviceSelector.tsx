import React, { useState } from 'react';
import { View, Text, Modal, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Device } from '../types/api';

interface Props {
  visible: boolean;
  onClose: () => void;
  devices: Device[];
  currentDeviceId?: string;
  onSelect: (device: Device) => void;
}

export const DeviceSelector: React.FC<Props> = ({ visible, onClose, devices, currentDeviceId, onSelect }) => {
  const [selectedId, setSelectedId] = useState<string | undefined>(currentDeviceId);

  React.useEffect(() => {
    if (visible) {
      setSelectedId(currentDeviceId);
    }
  }, [visible, currentDeviceId]);

  const handleApply = () => {
    const device = devices.find(d => d.id === selectedId);
    if (device) {
      onSelect(device);
    }
    onClose();
  };

  const renderItem = ({ item }: { item: Device }) => {
    const isSelected = item.id === selectedId;
    return (
      <TouchableOpacity 
        style={[styles.deviceItem, isSelected && styles.selectedDeviceItem]} 
        onPress={() => setSelectedId(item.id)}
      >
        <Ionicons name="desktop-outline" size={24} color={isSelected ? '#007AFF' : '#333'} />
        <Text style={[styles.deviceName, isSelected && styles.selectedDeviceText]}>
          {item.name || item.clientId}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>Cambiar dispositivo</Text>
          <Text style={styles.subtitle}>Selecciona dispositivo</Text>
          
          <FlatList
            data={devices}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={styles.listContent}
          />

          <View style={styles.footer}>
            <TouchableOpacity style={styles.button} onPress={handleApply}>
              <Text style={styles.buttonText}>Aplicar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={onClose}>
              <Text style={[styles.buttonText, styles.cancelButtonText]}>Cancelar</Text>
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
  modalContainer: {
    width: '90%',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  list: {
    maxHeight: 300,
  },
  listContent: {
    paddingBottom: 10,
  },
  deviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: 'white',
  },
  selectedDeviceItem: {
    borderColor: '#007AFF',
    backgroundColor: '#E3F2FD',
  },
  deviceName: {
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  selectedDeviceText: {
    color: '#007AFF',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    marginTop: 16,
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
