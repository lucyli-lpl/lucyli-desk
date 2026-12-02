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

/** Her signature cobalt speech-bubble hair clip, as a small inline icon. */
function ClipIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 24" className={className} aria-hidden="true">
      <path
        d="M5 2.5 H23 A3.5 3.5 0 0 1 26.5 6 V13 A3.5 3.5 0 0 1 23 16.5 H12 L6.5 21.5 L7.5 16.5 H5 A3.5 3.5 0 0 1 1.5 13 V6 A3.5 3.5 0 0 1 5 2.5 Z"
        fill="#2F5DA8"
        stroke="#2B2320"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="9.5" r="1.6" fill="#fff" />
      <circle cx="14" cy="9.5" r="1.6" fill="#fff" />
      <circle cx="19" cy="9.5" r="1.6" fill="#fff" />
    </svg>
  );
}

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

  // The chat bubble floats on the wall to the upper right of Lucia, its tail pointing at her.
  const bubbleLeft = Math.max(16, stageLeft + 760 * scale);
  const bubbleWidth = Math.min(600, w - bubbleLeft - 32);
  const bubbleTop = Math.max(24, stageTop + 70 * scale);
  const bubbleHeight = Math.min(stageTop + 690 * scale - bubbleTop, h - bubbleTop - 24);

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

      {/* Chat: a giant version of her speech-bubble hair clip, drawn in the room's own style */}
      <div
        className={`absolute flex flex-col rounded-[30px] border-[2.5px] border-[#2B2320] bg-[#FFFBF3] text-[#2B2320] shadow-[0_6px_0_rgba(43,35,32,0.14)] transition-all duration-500 ${
          settled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
        style={
          isNarrow
            ? { left: 12, right: 12, bottom: 12, height: '62vh' }
            : { left: bubbleLeft, width: bubbleWidth, top: bubbleTop, height: bubbleHeight }
        }
      >
        {/* Tail pointing down-left at Lucia */}
        {!isNarrow && (
          <svg
            aria-hidden="true"
            width="58"
            height="46"
            viewBox="0 0 58 46"
            className="pointer-events-none absolute"
            style={{ left: -38, bottom: 52 }}
          >
            <path d="M58 4 C44 10, 22 22, 2 42 C20 40, 42 32, 58 26" fill="#FFFBF3" />
            <path d="M58 4 C44 10, 22 22, 2 42 C20 40, 42 32, 58 26" fill="none" stroke="#2B2320" strokeWidth="2.5" strokeLinejoin="round" />
            <rect x="55.5" y="4" width="4" height="22" fill="#FFFBF3" />
          </svg>
        )}

        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <div className="flex items-center gap-2">
            <ClipIcon className="h-6 w-7" />
            <div>
              <div className="text-[15px] font-bold tracking-[-0.01em]">Lucia</div>
              <div className="text-[11.5px] text-[#2B2320]/55">
                {night ? '上海这会儿是晚上，她刚被你叫醒' : '坐下聊聊 Pinlu 吧'}
              </div>
            </div>
          </div>
          <button
            onClick={onLeave}
            className="inline-flex items-center gap-1 rounded-full border-2 border-[#2B2320] bg-[#F6EFE3] px-3 py-1 text-[12px] font-semibold transition hover:-translate-y-0.5 hover:bg-[#F3E2C7]"
          >
            <LogOut className="h-3.5 w-3.5" />
            回到桌面
          </button>
        </div>

        <div className="mx-6 border-t-2 border-dashed border-[#2B2320]/15" />

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4 select-text">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-[18px] px-3.5 py-2.5 text-[14px] leading-[1.7] ${
                  m.role === 'user' ? 'rounded-br-[6px] bg-[#2F5DA8] text-white' : 'rounded-bl-[6px] bg-[#F3E9DA]'
                }`}
              >
                {m.text}
              </div>
              {m.action && (
                <button
                  onClick={() => onAction(m.action!.openAppId)}
                  className="mt-2 inline-flex items-center gap-1 rounded-full border-2 border-[#2B2320] bg-[#FFFBF3] px-3 py-1 text-[12px] font-semibold transition hover:-translate-y-0.5 hover:bg-[#F3E2C7]"
                >
                  {m.action.label}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
          {isThinking && (
            <div className="inline-flex items-center gap-1.5 rounded-[14px] rounded-bl-[5px] border-2 border-[#2B2320] bg-[#2F5DA8] px-3 py-2">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white [animation-delay:240ms]" />
            </div>
          )}
          <div ref={endRef} />
        </div>

        {isNarrow ? (
          <div className="flex gap-1.5 overflow-x-auto px-5 pb-2">
            {quickPrompts.map((p) => (
              <button
                key={p}
                onClick={() => submit(p)}
                className="shrink-0 rounded-full border-2 border-[#2B2320]/80 bg-[#F6EFE3] px-2.5 py-1 text-[12px]"
              >
                {p}
              </button>
            ))}
          </div>
        ) : (
          <div className="px-6 pb-2 text-[12px] text-[#2B2320]/50">房间里的东西都可以点，点一下就是问我一个问题</div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="mx-5 mb-5 flex items-center gap-2 rounded-full border-2 border-[#2B2320] bg-[#F6EFE3] py-1.5 pl-4 pr-1.5"
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="问点关于 Pinlu 的事..."
            className="flex-1 bg-transparent text-[14px] placeholder:text-[#2B2320]/40 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="发送"
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#2B2320] bg-[#2F5DA8] text-white transition hover:-translate-y-0.5"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
