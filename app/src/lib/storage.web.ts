/** SecureStore는 웹을 지원하지 않아 localStorage를 쓴다. 쓸 수 없는 환경이면 이번 세션 동안만 유지된다. */
export const storage = {
  read: async (key: string): Promise<string | null> => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write: async (key: string, value: string | null) => {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // 저장하지 못해도 메모리의 토큰으로 계속 동작한다.
    }
  },
};
