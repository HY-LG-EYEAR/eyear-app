import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribe = () => () => {};

/**
 * 서버 렌더링에서는 사용자의 색상 설정을 알 수 없다.
 * 하이드레이션이 끝날 때까지 light를 반환해 서버와 클라이언트의 첫 화면을 맞춘다.
 */
export function useColorScheme() {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const colorScheme = useRNColorScheme();
  return hydrated ? colorScheme : 'light';
}
