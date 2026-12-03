/** EYEAR 디자인 토큰. 강조색은 LG 로고 계열 진분홍(#a50034), 바탕은 연분홍. */
import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#fbf3f6',
    surface: '#ffffff',
    surfaceAlt: '#f5e8ed',
    text: '#17212b',
    textSecondary: '#566472',
    line: '#efdde4',
    accent: '#a50034',
    onAccent: '#ffffff',
    accentSoft: '#fbe3ea',
    warn: '#a15c00',
    warnSoft: '#fbedd5',
    danger: '#b3261e',
    onDanger: '#ffffff',
  },
  dark: {
    background: '#11171c',
    surface: '#1b2329',
    surfaceAlt: '#2a343c',
    text: '#eef2f5',
    textSecondary: '#a3b0bb',
    line: '#303b44',
    accent: '#ff6f96',
    onAccent: '#2b0612',
    accentSoft: '#3a1522',
    warn: '#f0b458',
    warnSoft: '#3b2c14',
    danger: '#f2877f',
    onDanger: '#2b0805',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };

export const Spacing = {
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
} as const;

export const Radius = {
  card: 16,
  control: 12,
  pill: 999,
} as const;

/** 네이티브 탭 바는 높이를 잴 수 없어 플랫폼별 값으로 여백을 둔다. 웹 탭 바는 스크롤 영역 밖에 있다. */
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;

/** 넓은 화면(웹)에서도 모바일 폭을 유지한다. */
export const MaxContentWidth = 520;
