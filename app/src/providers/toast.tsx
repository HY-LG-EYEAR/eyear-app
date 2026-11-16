import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const DURATION_MS = 3000;

const ToastContext = createContext<(message: string) => void>(() => {});

export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: PropsWithChildren) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  const show = useCallback((next: string) => {
    setMessage(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), DURATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext value={show}>
      {children}
      {message ? (
        <View
          pointerEvents="none"
          style={[styles.wrap, { bottom: insets.bottom + BottomTabInset + Spacing.six + Spacing.five }]}>
          <View style={[styles.toast, { backgroundColor: theme.text }]}>
            <Text accessibilityLiveRegion="polite" style={[styles.text, { color: theme.surface }]}>
              {message}
            </Text>
          </View>
        </View>
      ) : null}
    </ToastContext>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.four, right: Spacing.four, alignItems: 'center' },
  toast: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Radius.control,
    maxWidth: 480,
  },
  text: { fontSize: 14, lineHeight: 20 },
});
