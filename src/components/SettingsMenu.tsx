import React from 'react';
import { View, Text, Modal, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSync: () => void;
  onChangeDevice: () => void;
  onCheckUpdates: () => void;
  onClearHistory: () => void;
  onAbout: () => void;
  onLogout: () => void;
}

export const SettingsMenu: React.FC<Props> = ({ 
  visible, 
  onClose, 
  onSync, 
  onChangeDevice,
  onCheckUpdates,
  onClearHistory,
  onAbout,
  onLogout
}) => {
  const { isDarkMode, toggleTheme, colors } = useTheme();

  const menuItems = [
    { icon: 'cloud-upload-outline', label: 'Sincronizar ahora', action: onSync },
    { icon: 'desktop-outline', label: 'Cambiar dispositivo', action: onChangeDevice },
    { icon: 'refresh-outline', label: 'Buscar actualizaciones', action: onCheckUpdates },
    { 
      icon: isDarkMode ? 'sunny-outline' : 'moon-outline', 
      label: isDarkMode ? 'Modo claro' : 'Modo oscuro', 
      action: toggleTheme 
    },
    { icon: 'trash-outline', label: 'Borrar historial', action: onClearHistory },
    { icon: 'information-circle-outline', label: 'Acerca de', action: onAbout },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={[styles.menuContainer, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.text }]}>Ajustes</Text>
          <ScrollView>
            {menuItems.map((item, index) => (
              <TouchableOpacity key={index} style={styles.menuItem} onPress={() => {
                item.action();
                if (item.label !== 'Modo oscuro' && item.label !== 'Modo claro') {
                   onClose();
                }
              }}>
                <Ionicons name={item.icon as any} size={22} color={colors.text} />
                <Text style={[styles.menuLabel, { color: colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
            
            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <TouchableOpacity style={styles.menuItem} onPress={() => {
              onLogout();
              onClose();
            }}>
              <Ionicons name="log-out-outline" size={22} color="#ef4444" />
              <Text style={[styles.menuLabel, { color: "#ef4444" }]}>Cerrar sesión</Text>
            </TouchableOpacity>

          </ScrollView>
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
  menuContainer: {
    width: '80%',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    marginBottom: 16,
    paddingHorizontal: 16,
    fontWeight: '600',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  menuLabel: {
    marginLeft: 16,
    fontSize: 16,
    fontWeight: '400',
  },
  divider: {
    height: 1,
    marginVertical: 10,
    marginHorizontal: 16,
  }
});
