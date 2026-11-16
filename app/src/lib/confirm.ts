import { Alert, Platform } from 'react-native';

/** 삭제처럼 되돌릴 수 없는 동작을 확인한다. Alert는 웹에서 동작하지 않아 분기한다. */
export function confirmDestructive(message: string, actionLabel = '삭제') {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      '확인',
      message,
      [
        { text: '취소', style: 'cancel', onPress: () => resolve(false) },
        { text: actionLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
