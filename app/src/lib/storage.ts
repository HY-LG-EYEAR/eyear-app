import * as SecureStore from 'expo-secure-store';

/** 네이티브 저장소. 인증 토큰이 들어가므로 SecureStore를 쓴다. 웹은 storage.web.ts를 쓴다. */
export const storage = {
  read: async (key: string) => {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null; // 키 저장소를 읽지 못하면 다시 로그인하게 한다.
    }
  },
  write: async (key: string, value: string | null) => {
    if (value == null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  },
};
