
/**
 * Utility to convert a file URI to a Base64 string using fetch and FileReader.
 * This replaces the deprecated FileSystem.readAsStringAsync for Base64 encoding.
 * 
 * @param uri The local file URI
 * @returns Promise resolving to the Base64 string (without data prefix)
 */
export const uriToBase64 = async (uri: string): Promise<string> => {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // remove "data:application/octet-stream;base64," or similar prefix
        // The result is usually "data:<mime>;base64,<content>"
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = (error) => {
        reject(error);
      };
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Error converting URI to Base64:', error);
    throw error;
  }
};
