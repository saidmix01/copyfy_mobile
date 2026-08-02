import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Toast from 'react-native-toast-message';
import { ClipboardItem as ClipboardItemType } from '../types/api';
import { useTheme } from '../context/ThemeContext';

interface Props {
  item: ClipboardItemType;
  onToggleFavorite: (item: ClipboardItemType) => void;
  onDelete: (id: string) => void;
}

export const ClipboardItem: React.FC<Props> = ({ item, onToggleFavorite, onDelete }) => {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const handleCopy = async () => {
    try {
      if (item.type === 'image') {
        const base64 = item.value.replace(/^data:image\/[a-z]+;base64,/, '');
        await Clipboard.setImageAsync(base64);
        Toast.show({
          type: 'success',
          text1: 'Copiado',
          text2: 'Imagen copiada al portapapeles'
        });
      } else {
        await Clipboard.setStringAsync(item.value);
        Toast.show({
          type: 'success',
          text1: 'Copiado',
          text2: 'Texto copiado al portapapeles'
        });
      }
    } catch (error) {
      console.error('Copy error', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'No se pudo copiar el contenido'
      });
    }
  };

  const isLink = (text: string) => text.startsWith('http://') || text.startsWith('https://');
  const isCode = (text: string) => text.includes('{') || text.includes('function') || text.includes('const');

  const renderContent = () => {
    if (item.type === 'image') {
      const imageUri = item.value.startsWith('data:') 
        ? item.value 
        : `data:image/png;base64,${item.value}`;
        
      return (
        <Image 
          source={{ uri: imageUri }} 
          style={[styles.imageContent, { backgroundColor: colors.background }]}
          resizeMode="contain"
        />
      );
    }

    return (
      <Text 
        style={[
          styles.content, 
          { color: colors.text },
          isCode(item.value) && [styles.codeContent, { backgroundColor: colors.background, color: colors.primary }],
          isLink(item.value) && styles.linkContent
        ]} 
        numberOfLines={expanded ? undefined : 4}
      >
        {item.value}
      </Text>
    );
  };

  const renderRightActions = (progress: any, dragX: any) => {
    const scale = dragX.interpolate({
      inputRange: [-100, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });

    return (
      <View style={styles.deleteActionContainer}>
        <View style={styles.deleteAction}>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Ionicons name="trash-outline" size={32} color="white" />
          </Animated.View>
        </View>
      </View>
    );
  };

  const showFooter = item.type === 'text' && item.value.length > 100;

  return (
    <View style={styles.itemContainer}>
      <Swipeable
        renderRightActions={renderRightActions}
        onSwipeableOpen={() => onDelete(item.id)}
      >
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.header, !showFooter && { marginBottom: 0 }]}>
            <TouchableOpacity onPress={handleCopy} style={styles.contentContainer}>
              {renderContent()}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onToggleFavorite(item)} style={styles.favoriteButton}>
              <Ionicons 
                name={item.favorite ? "star" : "star-outline"} 
                size={24} 
                color={item.favorite ? "#FFD700" : colors.subtext} 
              />
            </TouchableOpacity>
          </View>
          
          {showFooter && (
            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              <View style={styles.actionsLeft} />
              <View style={styles.actionsRight}>
                <TouchableOpacity onPress={() => setExpanded(!expanded)} style={[styles.expandButton, { backgroundColor: colors.background }]}>
                  <Text style={[styles.expandText, { color: colors.secondary }]}>{expanded ? 'Ver menos' : 'Ver más'}</Text>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.secondary} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Swipeable>
    </View>
  );
};

const styles = StyleSheet.create({
  itemContainer: {
    marginBottom: 16,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  contentContainer: {
    flex: 1,
    paddingRight: 12,
  },
  content: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  imageContent: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    backgroundColor: '#f8f8f8',
  },
  codeContent: {
    fontFamily: 'monospace',
    color: '#0984e3',
    backgroundColor: '#f8f9fa',
    padding: 8,
    borderRadius: 6,
    fontSize: 13,
  },
  linkContent: {
    color: '#00b894',
    textDecorationLine: 'underline',
  },
  favoriteButton: {
    padding: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  expandText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  deleteAction: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
  },
  deleteActionContainer: {
    backgroundColor: '#ff4444',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
  },
});
