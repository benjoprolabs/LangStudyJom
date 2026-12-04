import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { S, type StringKey } from './strings';

export type Lang = 'ms' | 'en';
type Vars = Record<string, string | number>;
export type T = (key: StringKey, vars?: Vars) => string;

export function translate(lang: Lang, key: StringKey, vars?: Vars): string {
  const entry = S[key];
  let s: string = entry ? entry[lang === 'ms' ? 0 : 1] : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Translate a dynamic key (e.g. `trend.${status}`); falls back to the key itself if it does not exist. */
export const tKey = (t: T, key: string, vars?: Vars) => (key in S ? t(key as StringKey, vars) : key);

const Ctx = createContext<{ lang: Lang; t: T }>({ lang: 'ms', t: (k, v) => translate('ms', k, v) });

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = useCallback<T>((k, v) => translate(lang, k, v), [lang]);
  return <Ctx.Provider value={{ lang, t }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
