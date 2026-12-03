import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { STRINGS, type StringKey } from './strings';

export type Lang = 'en' | 'zh';

/** Text in both languages. Either side may be missing: then the other is shown with a small language tag. */
export type Bi = { en?: string; zh?: string };

const STORAGE_KEY = 'lucy-desk-lang';

/** First visit: follow the browser (any Chinese locale gets Chinese, everyone else English). After that: the visitor's choice. */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    /* storage can be unavailable */
  }
  const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  return langs.some((l) => l?.toLowerCase().startsWith('zh')) ? 'zh' : 'en';
}

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** UI string by key; {name} placeholders are filled from vars. */
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<LangCtx | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const t = useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => {
      let s: string = STRINGS[key][lang];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang(): LangCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLang must be used inside <LangProvider>');
  return c;
}

/** Pick one language from bilingual content. `only` is set when the wanted language is missing. */
export function pick(v: Bi | string | undefined, lang: Lang): { text: string; only?: Lang } {
  if (v == null) return { text: '' };
  if (typeof v === 'string') return { text: v };
  const want = v[lang];
  if (want) return { text: want };
  const other: Lang = lang === 'en' ? 'zh' : 'en';
  return v[other] ? { text: v[other]!, only: other } : { text: '' };
}

/** Plain-text version of pick, for places that cannot show a tag (titles, aria labels). */
export const tx = (v: Bi | string | undefined, lang: Lang) => pick(v, lang).text;

/** Small tag shown next to content that exists in one language only. */
export function OnlyTag({ only, className = '' }: { only?: Lang; className?: string }) {
  const { lang } = useLang();
  if (!only) return null;
  const label = only === 'zh' ? (lang === 'en' ? 'Chinese' : '中文') : lang === 'zh' ? '英文' : 'English';
  return (
    <span
      className={`ml-1.5 inline-block rounded border border-current/20 px-1 align-middle text-[10px] font-medium leading-[15px] opacity-60 ${className}`}
    >
      {label}
    </span>
  );
}

/** Bilingual text with its tag, for body content. */
export function BiText({ v, className }: { v: Bi | string | undefined; className?: string }) {
  const { lang } = useLang();
  const p = pick(v, lang);
  return (
    <>
      {p.text}
      <OnlyTag only={p.only} className={className} />
    </>
  );
}
