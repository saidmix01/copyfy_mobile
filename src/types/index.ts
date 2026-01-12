export interface User {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface FavoriteItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  url: string;
  type: 'pdf' | 'text';
  size: number;
}

export type RootStackParamList = {
  Login: undefined;
  Main: undefined;
  ShareConfirm: {
    content: {
      text?: string | null;
      files?: Array<{
        path: string;
        mimeType: string;
        fileName: string;
        size?: number;
      }> | null;
      webUrl?: string | null;
      type: 'text' | 'file' | 'url';
    };
  };
};

export type MainTabParamList = {
  Clipboard: undefined;
  Documents: undefined;
  Favorites: undefined;
};
