import { useEffect, useState } from 'react';
import { useLang, type Lang } from '../i18n';

interface MenuBarProps {
  dataSource: 'supabase' | 'local';
  onlineCount: number;
  onReplayBoot: () => void;
}

export function MenuBar({ dataSource, onlineCount, onReplayBoot }: MenuBarProps) {
  const { lang, setLang, t } = useLang();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const locale = lang === 'zh' ? 'zh-CN' : 'en-US';
  const date = now.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
  const time = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });

  return (
    <header className="liquid-glass-subtle fixed inset-x-0 top-0 z-50 flex h-8 items-center justify-between whitespace-nowrap px-3 text-[12px] text-stone-800 sm:px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onReplayBoot}
          title={t('menu.replayBoot')}
          className="font-bold tracking-wider text-zinc-900 transition hover:opacity-65"
        >
          LPL
        </button>
        <span className="font-medium text-zinc-800">Lucy Li</span>
        <span className="hidden text-zinc-400 md:inline">{t('menu.role')}</span>
      </div>

      <div className="flex items-center gap-2.5 text-zinc-700 sm:gap-3">
        <span
          title={dataSource === 'supabase' ? t('menu.liveOn') : t('menu.liveOff')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-600"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              dataSource === 'supabase' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
            }`}
          />
          {t('menu.online', { n: onlineCount })}
        </span>

        {/* Language: sits by the clock, where macOS keeps the input source */}
        <div
          role="radiogroup"
          aria-label={t('menu.langSwitch')}
          className="inline-flex shrink-0 items-center rounded-full bg-black/[0.04] p-0.5 text-[11px] font-medium"
        >
          {(['en', 'zh'] as Lang[]).map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={`rounded-full px-2 py-px transition ${
                lang === l ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {l === 'en' ? 'EN' : '中'}
            </button>
          ))}
        </div>

        <span className="shrink-0 font-medium tabular-nums tracking-tight">
          {/* phones only have room for the time */}
          <span className="hidden sm:inline">{date} </span>
          {time}
        </span>
      </div>
    </header>
  );
}
