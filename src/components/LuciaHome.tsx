import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, LogOut, Send } from 'lucide-react';
import type { BotReply } from '../data/persona';

export type HomeMood = 'listen' | 'think' | 'talk' | 'wake';

export interface HomeMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  action?: BotReply['action'];
}

interface LuciaHomeProps {
  night: boolean;
  mood: HomeMood;
  messages: HomeMessage[];
  isThinking: boolean;
  quickPrompts: string[];
  onAsk: (text: string) => void;
  onAction: (appId: string) => void;
  onLeave: () => void;
  /** True while the curtain is still moving; the chat waits until she has turned around. */
  settled: boolean;
}

/** Room artwork is drawn at 1672 x 941; everything in the room is placed in these units. */
const STAGE_W = 1672;
const STAGE_H = 941;
/** Lucia sits on the cobalt floor cushion. */
const SEAT = { left: 448, bottom: 70, height: 360 };

/**
 * Things in her room double as conversation starters: each prop asks one question.
 * Positions are in stage units: left edge, bottom edge (y of the surface it rests on), width.
 */
const PROPS = [
  { id: 'manuscript', label: '手稿', question: '她写什么样的小说？', left: 66, bottom: 230, width: 128, aspect: 395 / 420 },
  { id: 'plush', label: '毛绒玩偶', question: '她在琢磨什么 AI 硬件？', left: 150, bottom: 492, width: 150, aspect: 306 / 417 },
  { id: 'frame', label: '相框', question: '说说她的背景？', left: 232, bottom: 622, width: 122, aspect: 298 / 374 },
  { id: 'laptop', label: '电脑', question: '她最近在做什么 AI 项目？', left: 1440, bottom: 532, width: 175, aspect: 360 / 440 },
  { id: 'shoes', label: '跑鞋', question: '她的一天是怎么过的？', left: 36, bottom: 905, width: 172, aspect: 296 / 454 },
  { id: 'mailbox', label: '信箱', question: '怎么联系她？', left: 74, bottom: 358, width: 100, aspect: 358 / 359 },
] as const;

const SPRITE: Record<HomeMood, string> = {
  listen: '/pet/sit-listen.webp',
  think: '/pet/sit-think.webp',
  talk: '/pet/sit-talk.webp',
  wake: '/pet/sit-wake.webp',
};

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return vp;
}

export function LuciaHome({
  night,
  mood,
  messages,
  isThinking,
  quickPrompts,
  onAsk,
  onAction,
  onLeave,
  settled,
}: LuciaHomeProps) {
  const { w, h } = useViewport();
  const [input, setInput] = useState('');
  const [hoverProp, setHoverProp] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Scale the room to cover the viewport, centred.
  const scale = Math.max(w / STAGE_W, h / STAGE_H);
  const stageW = STAGE_W * scale;
  const stageH = STAGE_H * scale;
  const stageLeft = (w - stageW) / 2;
  const stageTop = (h - stageH) / 2;
  const isNarrow = w < 820;

  // Chat panel sits on the empty wall, to the right of Lucia's cushion.
  const panelLeft = Math.max(16, stageLeft + 790 * scale);
  const panelWidth = Math.min(440, w - panelLeft - 24);

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isThinking]);

  useEffect(() => {
    if (settled) inputRef.current?.focus({ preventScroll: true });
  }, [settled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onLeave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLeave]);

  const submit = (text: string) => {
    if (!text.trim()) return;
    onAsk(text);
    setInput('');
  };

  const luciaStyle = isNarrow
    ? { left: 12, bottom: `calc(62vh + 6px)`, height: 150 }
    : {
        left: stageLeft + SEAT.left * scale,
        top: stageTop + (STAGE_H - SEAT.bottom) * scale - SEAT.height * scale,
        height: SEAT.height * scale,
      };

  return (
    <div className="fixed inset-0 z-[80] overflow-hidden bg-[#f3e9da]" role="dialog" aria-label="Lucia 的家">
      <img
        src={night ? '/home/room-night.webp' : '/home/room-day.webp'}
        alt=""
        draggable={false}
        className="pointer-events-none absolute max-w-none select-none"
        style={{ left: stageLeft, top: stageTop, width: stageW, height: stageH }}
      />

      {/* Clickable props around the room (wide screens only; on phones the room is cropped) */}
      {!isNarrow &&
        PROPS.map((p) => {
          const w = p.width * scale;
          const hgt = w * p.aspect;
          const left = stageLeft + p.left * scale;
          const top = stageTop + p.bottom * scale - hgt;
          const active = hoverProp === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${p.label}：${p.question}`}
              onMouseEnter={() => setHoverProp(p.id)}
              onMouseLeave={() => setHoverProp((cur) => (cur === p.id ? null : cur))}
              onFocus={() => setHoverProp(p.id)}
              onBlur={() => setHoverProp((cur) => (cur === p.id ? null : cur))}
              onClick={() => settled && !isThinking && submit(p.question)}
              className="group absolute p-0 focus:outline-none"
              style={{ left, top, width: w, height: hgt }}
            >
              <img
                src={`/home/props/${p.id}.webp`}
                alt=""
                draggable={false}
                className={`h-full w-full select-none transition-transform duration-200 ease-out ${
                  active
                    ? '-translate-y-1.5 drop-shadow-[0_6px_6px_rgba(43,35,32,0.18)]'
                    : 'drop-shadow-[0_2px_2px_rgba(43,35,32,0.08)]'
                }`}
              />
              {active && (
                <span className={`liquid-glass-pill pointer-events-none absolute -top-8 whitespace-nowrap ${left < 90 ? 'left-0' : 'left-1/2 -translate-x-1/2'} rounded-full px-2.5 py-1 text-[11px] font-medium text-stone-700`}
                  style={left < 90 ? { marginLeft: Math.max(0, 10 - left) } : undefined}
                >
                  {p.question}
                </span>
              )}
            </button>
          );
        })}

      {/* Lucia on her cushion */}
      <img
        key={mood}
        src={SPRITE[mood]}
        alt={mood === 'think' ? 'Lucia 正在想' : mood === 'talk' ? 'Lucia 正在说话' : 'Lucia'}
        draggable={false}
        className={`pet-anim pointer-events-none absolute w-auto select-none drop-shadow-[0_3px_4px_rgba(43,35,32,0.12)] ${
          settled ? 'animate-pet-sway-soft' : 'animate-pet-turn-in'
        }`}
        style={luciaStyle}
      />

      {/* Chat */}
      <div
        className={`liquid-glass absolute flex flex-col overflow-hidden rounded-[24px] transition-all duration-500 ${
          settled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
        style={
          isNarrow
            ? { left: 12, right: 12, bottom: 12, height: '62vh' }
            : { left: panelLeft, width: panelWidth, top: '9vh', height: 'min(600px, 74vh)' }
        }
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] bg-white/45 px-4 py-3">
          <div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-stone-900">
              <span className="h-2 w-2 rounded-full bg-[#2F5DA8]" />
              Lucia 的家
            </div>
            <div className="text-[10.5px] text-stone-500">
              {night ? '上海这会儿是晚上，她刚被你叫醒' : '坐下聊聊 Pinlu 吧'}
            </div>
          </div>
          <button
            onClick={onLeave}
            className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/70 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:bg-stone-900 hover:text-white"
          >
            <LogOut className="h-3 w-3" />
            回到桌面
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3 select-text">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[86%] rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-stone-900 text-white'
                    : 'border border-white/80 bg-white/85 text-stone-800 shadow-xs'
                }`}
              >
                {m.text}
              </div>
              {m.action && (
                <button
                  onClick={() => onAction(m.action!.openAppId)}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-stone-800 transition hover:bg-stone-900 hover:text-white"
                >
                  {m.action.label}
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
          {isThinking && (
            <div className="inline-flex items-center gap-1 rounded-2xl bg-white/75 px-3 py-2 text-[11px] text-stone-500">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400 [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400 [animation-delay:240ms]" />
            </div>
          )}
          <div ref={endRef} />
        </div>

        {!isNarrow ? (
          <div className="border-t border-black/[0.05] px-4 py-2 text-[11px] text-stone-500">
            房间里的东西都可以点，点一下就是问我一个问题
          </div>
        ) : (
        <div className="flex gap-1.5 overflow-x-auto border-t border-black/[0.05] px-3 py-2">
          {quickPrompts.map((p) => (
            <button
              key={p}
              onClick={() => submit(p)}
              className="shrink-0 rounded-full border border-black/[0.08] bg-white/75 px-2.5 py-1 text-[11px] text-stone-700 transition hover:bg-stone-900 hover:text-white"
            >
              {p}
            </button>
          ))}
        </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex items-center gap-2 border-t border-black/[0.06] bg-white/60 px-3 py-2.5"
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="问点关于 Pinlu 的事..."
            className="flex-1 bg-transparent text-[12.5px] text-stone-800 placeholder:text-stone-400 focus:outline-none"
          />
          <button
            type="submit"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-white transition hover:bg-stone-700"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
