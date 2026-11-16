import { router, type Href } from 'expo-router';
import { type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';

const MIN_TOUCH = 44;

export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

type ScreenProps = PropsWithChildren<{
  header: ReactNode;
  /** 하단 탭이 있는 화면이면 탭 바만큼 여백을 둔다. */
  tab?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}>;

/** 고정 헤더와 스크롤 본문으로 이루어진 화면 뼈대 */
export function Screen({ header, tab, refreshing = false, onRefresh, children }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.flex, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      {header}
      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined
        }
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Spacing.five + (tab ? BottomTabInset : 0) },
        ]}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type TopBarProps = {
  title: string;
  back?: boolean;
  actions?: ReactNode;
};

export function TopBar({ title, back, actions }: TopBarProps) {
  const theme = useTheme();
  return (
    <View style={styles.topBar}>
      {back ? <IconButton icon="back" label="뒤로" onPress={() => goBack()} /> : null}
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.topBarTitle, { color: theme.text }, !back && styles.topBarTitleLarge]}>
        {title}
      </Text>
      {actions}
    </View>
  );
}

type IconButtonProps = {
  icon: string;
  label: string;
  onPress: () => void;
  color?: string;
  filled?: boolean;
  badge?: number;
  selected?: boolean;
};

export function IconButton({ icon, label, onPress, color, filled, badge, selected }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label} ${badge}개` : label}
      aria-selected={selected}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: theme.surfaceAlt }]}>
      <Icon name={icon} color={color ?? theme.text} filled={filled} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}>
          <Text style={[styles.badgeText, { color: theme.onDanger }]}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.surface }, style]}>{children}</View>;
}

export function SectionTitle({ children }: PropsWithChildren) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.text }]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted, style }: PropsWithChildren<{ muted?: boolean; style?: object }>) {
  const theme = useTheme();
  return (
    <Text
      style={[muted ? styles.muted : styles.body, { color: muted ? theme.textSecondary : theme.text }, style]}>
      {children}
    </Text>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'primary' | 'danger';
  icon?: string;
  disabled?: boolean;
  small?: boolean;
};

export function Button({ label, onPress, variant = 'default', icon, disabled, small }: ButtonProps) {
  const theme = useTheme();
  const palette = {
    default: { bg: theme.surfaceAlt, fg: theme.text },
    primary: { bg: theme.accent, fg: theme.onAccent },
    danger: { bg: theme.surfaceAlt, fg: theme.danger },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: palette.bg },
        (pressed || disabled) && styles.dimmed,
      ]}>
      {icon ? <Icon name={icon} color={palette.fg} size={18} /> : null}
      <Text numberOfLines={1} style={[styles.buttonText, { color: palette.fg }]}>
        {label}
      </Text>
    </Pressable>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; disabled?: boolean };

export function Chip({ label, selected, onPress, disabled }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: selected ? theme.accent : theme.surface, borderColor: selected ? theme.accent : theme.line },
        disabled && styles.dimmed,
      ]}>
      <Text style={[styles.chipText, { color: selected ? theme.onAccent : theme.text }]}>{label}</Text>
    </Pressable>
  );
}

/** 가로로 스크롤되는 칩 묶음 */
export function ChipRow({ children }: PropsWithChildren) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.chipRowBleed}
      contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

export function ChipWrap({ children }: PropsWithChildren) {
  return <View style={styles.chipWrap}>{children}</View>;
}

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  highlighted?: boolean;
  selected?: boolean;
};

export function ListRow({
  title,
  subtitle,
  icon,
  trailing,
  onPress,
  chevron,
  highlighted,
  selected,
}: ListRowProps) {
  const theme = useTheme();
  const content = (
    <>
      {icon ? <Icon name={icon} color={theme.text} /> : null}
      <View style={styles.flex}>
        <Text style={[styles.listTitle, { color: theme.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.muted, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron" color={theme.textSecondary} size={20} /> : null}
    </>
  );
  const rowStyle = [styles.listRow, highlighted && { backgroundColor: theme.accentSoft }];
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: theme.surfaceAlt }]}>
      {content}
    </Pressable>
  );
}

/** 카드 하나에 담긴 행 묶음 */
export function List({ children }: PropsWithChildren) {
  const theme = useTheme();
  return <View style={[styles.list, { backgroundColor: theme.surface }]}>{children}</View>;
}

type FieldProps = TextInputProps & { label: string };

export function Field({ label, style, ...input }: FieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.line }, style]}
        {...input}
      />
    </View>
  );
}

export function FieldLabel({ children }: PropsWithChildren) {
  const theme = useTheme();
  return <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{children}</Text>;
}

type EmptyProps = { message: string; action?: string; onAction?: () => void };

export function Empty({ message, action, onAction }: EmptyProps) {
  return (
    <Card style={styles.empty}>
      <Body muted style={styles.center}>
        {message}
      </Body>
      {action && onAction ? <Button label={action} onPress={onAction} small /> : null}
    </Card>
  );
}

type GateProps<T> = {
  data: T | undefined;
  error: unknown;
  onRetry: () => void;
  children: (data: T) => ReactNode;
};

/** 첫 로딩과 오류 상태를 처리하고, 데이터가 있으면 내용을 그린다. */
export function Gate<T>({ data, error, onRetry, children }: GateProps<T>) {
  const theme = useTheme();
  if (data !== undefined) return <>{children(data)}</>;
  if (error) {
    return <Empty message={errorMessage(error)} action="다시 시도" onAction={onRetry} />;
  }
  return <ActivityIndicator accessibilityLabel="불러오는 중" color={theme.accent} style={styles.loading} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  dimmed: { opacity: 0.55 },
  loading: { marginTop: Spacing.six },
  content: { paddingHorizontal: Spacing.four, paddingTop: Spacing.one, gap: Spacing.three },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 56,
    paddingHorizontal: Spacing.two,
  },
  topBarTitle: { flex: 1, fontSize: 18, fontWeight: '700' },
  topBarTitleLarge: { fontSize: 24, paddingHorizontal: Spacing.two },
  iconButton: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  card: { borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.three },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginTop: Spacing.three },
  body: { fontSize: 15, lineHeight: 22 },
  muted: { fontSize: 13, lineHeight: 19 },
  button: {
    minHeight: MIN_TOUCH + 4,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  buttonSmall: { minHeight: MIN_TOUCH - 4, paddingHorizontal: Spacing.three },
  buttonText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  chip: {
    minHeight: 38,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  chipRowBleed: { marginHorizontal: -Spacing.four, flexGrow: 0 },
  chipRow: { paddingHorizontal: Spacing.four, gap: Spacing.two },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  list: { borderRadius: Radius.card, overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  listTitle: { fontSize: 15, fontWeight: '600', lineHeight: 21 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: MIN_TOUCH + 4,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  empty: { alignItems: 'center', paddingVertical: Spacing.six },
});
