import React, { useEffect } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useShareIntentContext } from 'expo-share-intent';
import LoginScreen from '../screens/LoginScreen';
import ClipboardScreen from '../screens/ClipboardScreen';
import ShareConfirmScreen from '../screens/ShareConfirmScreen';
import { RootStackParamList } from '../types';
import { View, ActivityIndicator } from 'react-native';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const { hasShareIntent, shareIntent } = useShareIntentContext();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();

  useEffect(() => {
    if (hasShareIntent && shareIntent && isAuthenticated && navigationRef.isReady()) {
       // Determine type
       let type: 'text' | 'file' | 'url' = 'text';
       if (shareIntent.files && shareIntent.files.length > 0) type = 'file';
       else if (shareIntent.webUrl) type = 'url';
       
       navigationRef.navigate('ShareConfirm', {
         content: {
           text: shareIntent.text,
           files: shareIntent.files,
           webUrl: shareIntent.webUrl,
           type
         }
       });
    }
  }, [hasShareIntent, shareIntent, isAuthenticated, navigationRef]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={ClipboardScreen} />
            <Stack.Screen 
              name="ShareConfirm" 
              component={ShareConfirmScreen} 
              options={{
                presentation: 'transparentModal',
                animation: 'fade',
                contentStyle: { backgroundColor: 'transparent' }
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
