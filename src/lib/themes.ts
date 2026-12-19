import type { TranslationKey } from './i18n';

export type ThemeId = 'navy' | 'sage' | 'lavender' | 'slate' | 'sand';

export interface ThemeDef {
  id: ThemeId;
  nameKey: TranslationKey;
  swatch: string;
  swatchDark: string;
  /** Fixed meta theme-color, independent of light/dark variant */
  metaColor: string;
}

export const THEMES: ThemeDef[] = [
  { id: 'navy', nameKey: 'themes.navy', swatch: '#1d3557', swatchDark: '#6d9bd8', metaColor: '#1d3557' },
  { id: 'sage', nameKey: 'themes.sage', swatch: '#2f6b4f', swatchDark: '#7fc39e', metaColor: '#182a20' },
  { id: 'lavender', nameKey: 'themes.lavender', swatch: '#6f6798', swatchDark: '#a89ed6', metaColor: '#16131f' },
  { id: 'slate', nameKey: 'themes.slate', swatch: '#4b5563', swatchDark: '#a3a8b8', metaColor: '#050506' },
  { id: 'sand', nameKey: 'themes.sand', swatch: '#a4552f', swatchDark: '#d9915f', metaColor: '#1c120c' },
];

export function themeClass(id: ThemeId, dark: boolean): string {
  return dark ? `theme-${id}-dark` : `theme-${id}`;
}
