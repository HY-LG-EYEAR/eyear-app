/** EYEAR 디자인 토큰. 웹 프론트엔드(frontend/css/app.css)와 같은 값을 쓴다. */
import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#f3f5f7',
    surface: '#ffffff',
    surfaceAlt: '#e9edf0',
    text: '#17212b',
    textSecondary: '#566472',
    line: '#dde3e8',
    accent: '#0f766e',
    onAccent: '#ffffff',
    accentSoft: '#d8f0ec',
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
    accent: '#4fc4b6',
    onAccent: '#06211e',
    accentSoft: '#173a36',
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
