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
};

export type MainTabParamList = {
  Favorites: undefined;
  Clipboard: undefined;
};
