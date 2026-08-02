import React, { useState } from 'react';
import { View, Text, Modal, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Device } from '../types/api';
import { useTheme } from '../context/ThemeContext';

interface Props {
  visible: boolean;
  onClose: () => void;
  devices: Device[];
  currentDeviceId?: string;
  onSelect: (device: Device) => void;
}

export const DeviceSelector: React.FC<Props> = ({ visible, onClose, devices, currentDeviceId, onSelect }) => {
  const { colors } = useTheme();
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
        style={[
          styles.deviceItem, 
          { borderColor: colors.border, backgroundColor: colors.card },
          isSelected && { borderColor: colors.primary, backgroundColor: colors.background }
        ]} 
        onPress={() => setSelectedId(item.id)}
      >
        <Ionicons name="desktop-outline" size={24} color={isSelected ? colors.primary : colors.text} />
        <Text style={[styles.deviceName, { color: colors.text }, isSelected && { color: colors.primary, fontWeight: '500' }]}>
          {item.name || item.clientId}
        </Text>
        {isSelected && (
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} style={{ marginLeft: 'auto' }} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={[styles.modalContainer, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.text }]}>Cambiar dispositivo</Text>
          <Text style={[styles.subtitle, { color: colors.subtext }]}>Selecciona dispositivo</Text>
          
          <FlatList
            data={devices}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={styles.listContent}
          />

          <View style={styles.footer}>
            <TouchableOpacity 
              style={[styles.button, styles.applyButton, { backgroundColor: colors.primary }]} 
              onPress={handleApply}
            >
              <Text style={[styles.buttonText, { color: '#fff' }]}>Aplicar</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.button, { borderColor: colors.border }]} 
              onPress={onClose}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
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
  },
  subtitle: {
    fontSize: 14,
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
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 8,
  },
  deviceName: {
    marginLeft: 12,
    fontSize: 16,
  },
  footer: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButton: {
    borderWidth: 0,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
