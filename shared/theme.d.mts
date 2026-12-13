export type ThemePreference='light'|'dark'|'system';
export type ResolvedTheme='light'|'dark';
export const themeStorageKey:string;
export function normalizeTheme(value:unknown):ThemePreference;
export function resolveTheme(preference:unknown,systemDark:boolean):ResolvedTheme;
