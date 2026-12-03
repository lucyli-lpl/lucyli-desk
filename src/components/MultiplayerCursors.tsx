import { isCoarsePointer } from '../lib/useViewport';
import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface RemoteCursor {
  id: string;
  name: string;
  color: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  lastSeen: number;
}

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

const CURSOR_PALETTE = [
  '#2563eb', // vivid blue
  '#059669', // emerald
  '#ea580c', // warm orange
  '#7c3aed', // violet
  '#e11d48', // rose
  '#0891b2', // cyan
];

function CursorArrow({ color, label }: { color: string; label: string }) {
  return (
    <div className="relative">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        className="drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)]"
      >
        <path
          d="M5.5 3.5L19 11.2L12.6 13.1L9.6 19.5L5.5 3.5Z"
          fill={color}
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      <span
        style={{ backgroundColor: color }}
        className="absolute left-4 top-4 whitespace-nowrap rounded-full border border-white/80 px-2 py-0.5 text-[10.5px] font-semibold tracking-tight text-white shadow-[0_4px_10px_rgba(0,0,0,0.16)]"
      >
        {label}
      </span>
    </div>
  );
}

interface MultiplayerCursorsProps {
  onOnlineCountChange?: (count: number) => void;
}

export function MultiplayerCursors({ onOnlineCountChange }: MultiplayerCursorsProps) {
  const [selfPos, setSelfPos] = useState<{ x: number; y: number } | null>(null);
  const [selfVisible, setSelfVisible] = useState(false);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);
  const [remotes, setRemotes] = useState<Record<string, RemoteCursor>>({});

  const identityRef = useRef<{ id: string; name: string; color: string } | null>(null);
  if (!identityRef.current) {
    const num = Math.floor(10 + Math.random() * 89);
    identityRef.current = {
      id: crypto.randomUUID(),
      name: `Guest #${num}`,
      color: CURSOR_PALETTE[num % CURSOR_PALETTE.length],
    };
  }

  const lastSentRef = useRef(0);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  // Track local cursor + click ripple
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      setSelfVisible(true);
      setSelfPos({ x: e.clientX, y: e.clientY });

      const now = performance.now();
      if (channelRef.current && now - lastSentRef.current > 40) {
        lastSentRef.current = now;
        const me = identityRef.current!;
        channelRef.current.send({
          type: 'broadcast',
          event: 'cursor',
          payload: {
            id: me.id,
            name: me.name,
            color: me.color,
            x: e.clientX / Math.max(1, window.innerWidth),
            y: e.clientY / Math.max(1, window.innerHeight),
          },
        });
      }
    };

    const onLeave = () => setSelfVisible(false);

    const onDown = (e: MouseEvent) => {
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev, { id, x: e.clientX, y: e.clientY }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 480);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseleave', onLeave);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('mousedown', onDown);
    };
  }, []);

  // Connect Supabase Realtime Broadcast + Presence for genuine multiplayer cursors
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      onOnlineCountChange?.(1);
      return;
    }

    const me = identityRef.current!;
    const channel = supabase.channel('pinlu-desk-multiplayer', {
      config: {
        presence: { key: me.id },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'cursor' }, ({ payload }) => {
        if (!payload || payload.id === me.id) return;
        setRemotes((prev) => ({
          ...prev,
          [payload.id]: {
            id: payload.id,
            name: payload.name,
            color: payload.color,
            x: payload.x,
            y: payload.y,
            lastSeen: Date.now(),
          },
        }));
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const activeIds = new Set(Object.keys(state));
        onOnlineCountChange?.(Math.max(1, activeIds.size));
        setRemotes((prev) => {
          const next: Record<string, RemoteCursor> = {};
          for (const [k, v] of Object.entries(prev)) {
            if (activeIds.has(k)) next[k] = v;
          }
          return next;
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ name: me.name, color: me.color });
        }
      });

    // Clean up stale cursors if a tab went idle
    const cleanup = setInterval(() => {
      const cutoff = Date.now() - 12000;
      setRemotes((prev) => {
        let changed = false;
        const next: Record<string, RemoteCursor> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.lastSeen > cutoff) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 4000);

    return () => {
      clearInterval(cleanup);
      supabase?.removeChannel(channel);
      channelRef.current = null;
    };
  }, [onOnlineCountChange]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[200] overflow-hidden">
      {/* Click ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{ left: r.x, top: r.y }}
          className="fixed -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full border-2 border-zinc-900/40 animate-ping"
        />
      ))}

      {/* Remote multiplayer cursors */}
      {Object.values(remotes).map((c) => (
        <div
          key={c.id}
          style={{
            transform: `translate3d(${c.x * window.innerWidth}px, ${c.y * window.innerHeight}px, 0)`,
          }}
          className="fixed left-0 top-0 transition-transform duration-75 ease-out"
        >
          <CursorArrow color={c.color} label={c.name} />
        </div>
      ))}

      {/* Self prominent Figma-style cursor (hotspot aligned to SVG arrow tip at 5.5, 3.5) */}
      {/* no drawn cursor on touch screens: a tap is not a pointer */}
      {selfVisible && selfPos && !isCoarsePointer() && (
        <div
          style={{
            transform: `translate3d(${selfPos.x - 5.5}px, ${selfPos.y - 3.5}px, 0)`,
          }}
          className="fixed left-0 top-0"
        >
          <CursorArrow color="#111827" label="You" />
        </div>
      )}
    </div>
  );
}
