export interface User {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  token: string;
  user: User;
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
        size?: number | null;
      }> | null;
      webUrl?: string | null;
      type: 'text' | 'file' | 'url';
    };
  };
};
