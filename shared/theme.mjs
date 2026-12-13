export const themeStorageKey='solti.theme';
export function normalizeTheme(value){return ['light','dark','system'].includes(value)?value:'system';}
export function resolveTheme(preference,systemDark){return normalizeTheme(preference)==='system'?(systemDark?'dark':'light'):normalizeTheme(preference);}
