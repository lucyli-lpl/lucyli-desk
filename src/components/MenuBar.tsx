import { useEffect, useState } from 'react';

interface MenuBarProps {
  dataSource: 'supabase' | 'local';
  onlineCount: number;
  onReplayBoot: () => void;
}

export function MenuBar({ dataSource, onlineCount, onReplayBoot }: MenuBarProps) {
  const [clock, setClock] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const formatted = now.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      setClock(formatted);
    };
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="liquid-glass-subtle fixed inset-x-0 top-0 z-50 flex h-8 items-center justify-between whitespace-nowrap px-4 text-[12px] text-stone-800">
      <div className="flex items-center gap-3">
        <button
          onClick={onReplayBoot}
          title="重播开机欢迎页"
          className="font-bold tracking-wider text-zinc-900 transition hover:opacity-65"
        >
          LPL
        </button>
        <span className="font-medium text-zinc-800">Lucy Li</span>
        <span className="hidden text-zinc-400 sm:inline">AI Product Manager</span>
      </div>

      <div className="flex items-center gap-3 text-zinc-700">
        <span
          title={
            dataSource === 'supabase'
              ? 'Supabase Realtime 多人实时光标已开启'
              : '本地模式（连接 Supabase 后开启多人实时光标）'
          }
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-600"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              dataSource === 'supabase' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
            }`}
          />
          {onlineCount} online
        </span>
        <span className="shrink-0 font-medium tabular-nums tracking-tight">{clock}</span>
      </div>
    </header>
  );
}
