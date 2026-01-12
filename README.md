# Copyfy Mobile

Mobile companion app for Copyfy, built with React Native and Expo.

## Features

- **Authentication**: JWT-based login using `expo-secure-store` for token storage.
- **Favorites**: View synchronized text snippets and copy them to clipboard.
- **Documents**: View and download synchronized documents (PDF/Text) and share them via system share sheet.
- **Offline First**: Uses `TanStack Query` for caching and data management.

## Tech Stack

- **Framework**: Expo (Managed Workflow)
- **Language**: TypeScript
- **Navigation**: React Navigation (Native Stack + Bottom Tabs)
- **State Management/Data Fetching**: TanStack Query (React Query)
- **Native Modules**:
  - `expo-clipboard`
  - `expo-file-system`
  - `expo-sharing`
  - `expo-secure-store`

## Getting Started

1. **Install Dependencies**

   ```bash
   npm install
   ```

2. **Run the App**

   ```bash
   npm start
   ```
   Then scan the QR code with Expo Go (Android/iOS).

## Project Structure

```
src/
  api/          # API client configuration (Axios + Interceptors)
  components/   # Reusable UI components
  context/      # Global state (AuthContext)
  navigation/   # Navigation setup (Stack + Tabs)
  screens/      # Screen components (Login, Favorites, Documents)
  types/        # TypeScript interfaces and types
  utils/        # Helper functions (Storage, etc.)
  hooks/        # Custom hooks
```

## Note on "Share to Copyfy"

Receiving data from the system Share Sheet (Share Intent) in Expo Managed Workflow requires configuring a config plugin (e.g., `expo-share-intent`). This requires a Development Build (not standard Expo Go).

To implement this in the future:
1. Install a share intent library.
2. Configure `app.json` plugins.
3. Build a custom dev client: `npx expo run:android` or `npx expo run:ios`.

For this MVP, we focus on the core functionality of viewing and retrieving content *from* Copyfy.
