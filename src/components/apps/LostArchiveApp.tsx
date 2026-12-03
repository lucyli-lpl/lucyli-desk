import { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { useLang } from '../../i18n';

const ARCHIVE_URL = 'https://lost-archive-bureau.vercel.app';

export function LostArchiveApp() {
  const { t } = useLang();
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="flex h-full flex-col bg-[#0a0c10] text-zinc-200">
      {/* Minimal Safari-style address bar */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/95 px-3 text-[11.5px]">
        <button
          onClick={() => setReloadKey((k) => k + 1)}
          title={t('archive.reload')}
          className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        <div className="flex-1 truncate rounded-md bg-zinc-950/90 px-3 py-1 text-center font-mono text-[11px] text-zinc-400 ring-1 ring-zinc-800">
          {ARCHIVE_URL}
        </div>

        <a
          href={ARCHIVE_URL}
          target="_blank"
          rel="noreferrer"
          title={t('archive.openFullTitle')}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
        >
          {t('archive.openFull')}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Real live Lost Archive Bureau website */}
      <iframe
        key={reloadKey}
        src={ARCHIVE_URL}
        title="Lost Archive Bureau"
        className="h-full w-full flex-1 border-0 bg-[#0a0c10]"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
}
