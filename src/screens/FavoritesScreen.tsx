import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useQuery } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { FavoriteItem } from '../types';
// import client from '../api/client';

// Mock data fetcher
const fetchFavorites = async (): Promise<FavoriteItem[]> => {
  // const { data } = await client.get('/favorites');
  // return data;
  
  // Mock data
  return [
    { id: '1', text: 'Sample favorite text 1', createdAt: new Date().toISOString() },
    { id: '2', text: 'Another clipboard item', createdAt: new Date().toISOString() },
    { id: '3', text: 'Important code snippet', createdAt: new Date().toISOString() },
  ];
};

export default function FavoritesScreen() {
  const { data: favorites, isLoading, refetch } = useQuery({
    queryKey: ['favorites'],
    queryFn: fetchFavorites,
  });

  const copyToClipboard = async (text: string) => {
    await Clipboard.setStringAsync(text);
    Toast.show({
      type: 'success',
      text1: 'Copied',
      text2: 'Text copied to clipboard'
    });
  };

  const shareText = async (text: string) => {
    try {
      await Share.share({
        message: text,
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Could not share text'
      });
    }
  };

  const renderItem = ({ item }: { item: FavoriteItem }) => (
    <View style={styles.card}>
      <Text style={styles.text}>{item.text}</Text>
      <View style={styles.actions}>
        <TouchableOpacity onPress={() => copyToClipboard(item.text)} style={styles.button}>
          <Text style={styles.buttonText}>Copy</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => shareText(item.text)} style={[styles.button, styles.shareButton]}>
          <Text style={styles.buttonText}>Share</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Text>Loading favorites...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={favorites}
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
    backgroundColor: '#f5f5f5',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  text: {
    fontSize: 16,
    marginBottom: 12,
    color: '#333',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  button: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#007AFF',
    borderRadius: 4,
    marginLeft: 10,
  },
  shareButton: {
    backgroundColor: '#34C759',
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
