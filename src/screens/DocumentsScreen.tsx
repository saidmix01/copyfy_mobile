import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useQuery } from '@tanstack/react-query';
import { DocumentItem } from '../types';

// Mock data fetcher
const fetchDocuments = async (): Promise<DocumentItem[]> => {
  // Mock data
  return [
    { id: '1', name: 'Manual.pdf', url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf', type: 'pdf', size: 10240 },
    { id: '2', name: 'Notes.txt', url: 'https://filesamples.com/samples/document/txt/sample1.txt', type: 'text', size: 2048 },
  ];
};

export default function DocumentsScreen() {
  const { data: documents, isLoading, refetch } = useQuery({
    queryKey: ['documents'],
    queryFn: fetchDocuments,
  });

  const downloadAndShare = async (doc: DocumentItem) => {
    try {
      const fileUri = FileSystem.documentDirectory + doc.name;
      
      Alert.alert('Downloading', `Downloading ${doc.name}...`);
      
      const { uri } = await FileSystem.downloadAsync(doc.url, fileUri);
      
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('Success', `File downloaded to: ${uri}`);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Could not download or share file');
    }
  };

  const renderItem = ({ item }: { item: DocumentItem }) => (
    <View style={styles.card}>
      <View style={styles.info}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.details}>{item.type.toUpperCase()} • {Math.round(item.size / 1024)} KB</Text>
      </View>
      <TouchableOpacity onPress={() => downloadAndShare(item)} style={styles.button}>
        <Text style={styles.buttonText}>Download</Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Text>Loading documents...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
    color: '#333',
  },
  details: {
    fontSize: 12,
    color: '#666',
  },
  button: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#007AFF',
    borderRadius: 6,
    marginLeft: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
