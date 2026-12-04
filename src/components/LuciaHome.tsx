import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { tx, useLang } from '../i18n';
import type { StringKey } from '../i18n/strings';
import { ArrowUpRight, LogOut, Send } from 'lucide-react';
import type { BotReply } from '../data/persona';

/** What the conversation needs from her right now; 'idle' leaves her free to look around or do her own thing. */
export type HomeMood = 'idle' | 'think' | 'talk' | 'talk-front' | 'wake';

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
  /** True while she is up on the curtain pulling it down, so she is not also on her cushion. */
  arriving: boolean;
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
  { id: 'manuscript', label: { en: 'Manuscript', zh: '手稿' }, question: { en: 'What kind of novel does she write?', zh: '她写什么样的小说？' }, left: 66, bottom: 230, width: 128, aspect: 395 / 420 },
  { id: 'plush', label: { en: 'Plush', zh: '毛绒玩偶' }, question: { en: 'What AI hardware is she dreaming up?', zh: '她在琢磨什么 AI 硬件？' }, left: 300, bottom: 908, width: 116, aspect: 306 / 417 },
  { id: 'frame', label: { en: 'Photo frame', zh: '相框' }, question: { en: 'Tell me about her background', zh: '说说她的背景？' }, left: 232, bottom: 622, width: 122, aspect: 298 / 374 },
  { id: 'laptop', label: { en: 'Laptop', zh: '电脑' }, question: { en: 'What AI projects is she working on?', zh: '她最近在做什么 AI 项目？' }, left: 1440, bottom: 532, width: 175, aspect: 360 / 440 },
  { id: 'shoes', label: { en: 'Running shoes', zh: '跑鞋' }, question: { en: 'What does her day look like?', zh: '她的一天是怎么过的？' }, left: 36, bottom: 905, width: 172, aspect: 296 / 454 },
  { id: 'mailbox', label: { en: 'Mailbox', zh: '信箱' }, question: { en: 'How can I reach her?', zh: '怎么联系她？' }, left: 74, bottom: 358, width: 100, aspect: 358 / 359 },
] as const;

/** Her little corner: a low tray within arm's reach of the cushion. Decor only, not clickable. */
const CORNER = [
  { id: 'tray', left: 772, bottom: 912, width: 150, aspect: 267 / 400 },
  { id: 'notebook', left: 796, bottom: 850, width: 40, aspect: 319 / 273 },
  { id: 'eggtarts', left: 836, bottom: 853, width: 74, aspect: 264 / 406 },
] as const;

type Gaze = 'right' | 'front' | 'left';
type Activity = 'write' | 'hug' | 'eggtart';

/** All seated sprites share one framing, so swapping them only changes what moved. */
const SEATED = {
  right: '/pet/sit-listen.webp',
  front: '/pet/sit-front.webp',
  left: '/pet/sit-left.webp',
  blink: '/pet/sit-blink.webp',
  think: '/pet/sit-think.webp',
  talk: '/pet/sit-talk.webp',
  'talk-front': '/pet/sit-talk-front.webp',
  wake: '/pet/sit-wake.webp',
  hug: '/pet/sit-hug.webp',
  eggtart: '/pet/sit-eggtart.webp',
} as const;
/** Lying on her stomach in front of the cushion, writing in her notebook. */
const LIE = { left: 470, bottom: 908, height: 220 };

const ACTIVITY_LABEL: Record<Activity, StringKey> = {
  write: 'home.act.write',
  hug: 'home.act.hug',
  eggtart: 'home.act.eggtart',
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);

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
  arriving,
}: LuciaHomeProps) {
  const { w, h } = useViewport();
  const vw = w;
  const { lang, t } = useLang();
  const [input, setInput] = useState('');
  const [hoverProp, setHoverProp] = useState<string | null>(null);
  // Until the visitor asks anything, the laptop shows its question: the shortest path to her work.
  const [pointLaptop, setPointLaptop] = useState(true);
  const [gaze, setGaze] = useState<Gaze>('right');
  const [blink, setBlink] = useState(false);
  const [activity, setActivity] = useState<Activity | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const luciaRef = useRef<HTMLDivElement | null>(null);

  // Attention bookkeeping, kept in refs so the timers below never go stale.
  const lastAttentionRef = useRef(Date.now());
  const typingAtRef = useRef(0);
  const glanceUntilRef = useRef(0);
  const keyCountRef = useRef(0);
  const lastActivityRef = useRef<Activity | null>(null);
  const activityRef = useRef<Activity | null>(null);
  activityRef.current = activity;
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const inputValRef = useRef('');
  inputValRef.current = input;

  // Scale the room to cover the viewport, centred. On screens taller than 16:9 (16:10 laptops, 4:3),
  // covering would crop the bookshelf and desk at the sides, so the whole width is kept instead and the
  // room sits on the floor, with plain wall continuing above it. Phones still crop (they get their own layout).
  const isNarrow = w < 820;
  const cover = Math.max(w / STAGE_W, h / STAGE_H);
  const scale = isNarrow ? cover : w / STAGE_W;
  const stageW = STAGE_W * scale;
  const stageH = STAGE_H * scale;
  const stageLeft = (w - stageW) / 2;
  const stageTop = isNarrow || stageH >= h ? (h - stageH) / 2 : h - stageH;

  // The chat bubble floats on the wall to the upper right of Lucia, its tail pointing at her.
  const bubbleLeft = Math.max(16, stageLeft + 760 * scale);
  // stop short of the laptop on the desk so it stays clickable
  const bubbleWidth = Math.min(600, w - bubbleLeft - 32, stageLeft + 1425 * scale - bubbleLeft);
  const bubbleTop = Math.max(24, stageTop + 70 * scale);
  const bubbleHeight = Math.min(stageTop + 690 * scale - bubbleTop, h - bubbleTop - 24);

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isThinking]);

  // She turns around to face you the moment the curtain is gone.
  const [turning, setTurning] = useState(false);
  useEffect(() => {
    if (!settled) return;
    inputRef.current?.focus({ preventScroll: true });
    setTurning(true);
    const t = window.setTimeout(() => setTurning(false), 600);
    return () => window.clearTimeout(t);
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
    setPointLaptop(false);
    setInput('');
    setActivity(null);
    lastAttentionRef.current = Date.now();
  };

  /** Anything the visitor does that she should notice: stop her own business and look. */
  const payAttention = (look: Gaze) => {
    lastAttentionRef.current = Date.now();
    if (activityRef.current) setActivity(null);
    setGaze(look);
  };

  // While she is speaking or thinking she drops whatever she was doing.
  useEffect(() => {
    if (mood !== 'idle') setActivity(null);
  }, [mood]);

  // Eyes follow the cursor around the room (three head directions), unless the visitor is typing.
  useEffect(() => {
    if (isNarrow) return;
    const onMove = (e: MouseEvent) => {
      const el = luciaRef.current;
      if (!el || activityRef.current) return;
      const now = Date.now();
      if (now - typingAtRef.current < 2500 || now < glanceUntilRef.current) return;
      const r = el.getBoundingClientRect();
      const hx = r.left + r.width * 0.55;
      const dx = e.clientX - hx;
      setGaze((g) => {
        if (dx > 160) return 'right';
        if (dx < -160) return 'left';
        if (Math.abs(dx) < 110) return 'front';
        return g;
      });
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [isNarrow]);

  // Blinking, and every now and then a glance at the shelf so she never just stares.
  useEffect(() => {
    let t: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 130);
        loop();
      }, rand(2600, 5200));
    };
    loop();
    const glance = window.setInterval(() => {
      if (activityRef.current || moodRef.current !== 'idle') return;
      if (Date.now() - typingAtRef.current < 4000) return;
      glanceUntilRef.current = Date.now() + 1400;
      setGaze('left');
      window.setTimeout(() => setGaze('front'), 1400);
    }, rand(9000, 15000));
    return () => {
      window.clearTimeout(t);
      window.clearInterval(glance);
    };
  }, []);

  // Typing: watch the input while keys are coming in, look up at you once they pause.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!typingAtRef.current || moodRef.current !== 'idle') return;
      const quiet = Date.now() - typingAtRef.current;
      if (quiet > 1500 && quiet < 2600 && inputValRef.current.trim()) setGaze('front');
    }, 300);
    return () => window.clearInterval(t);
  }, []);

  // Left alone for a while, she gets on with her own little things.
  useEffect(() => {
    if (!settled) return;
    const t = window.setInterval(() => {
      if (activityRef.current || moodRef.current !== 'idle') return;
      if (inputValRef.current.trim()) return;
      if (Date.now() - lastAttentionRef.current < 7000) return;
      const options = (['write', 'hug', 'eggtart'] as Activity[]).filter((a) => a !== lastActivityRef.current);
      const next = options[Math.floor(Math.random() * options.length)];
      lastActivityRef.current = next;
      setActivity(next);
      window.setTimeout(() => {
        setActivity((cur) => (cur === next ? null : cur));
        lastAttentionRef.current = Date.now() - 3000;
      }, rand(9000, 13000));
    }, 1500);
    return () => window.clearInterval(t);
  }, [settled]);

  const onType = () => {
    typingAtRef.current = Date.now();
    payAttention('right');
    keyCountRef.current += 1;
    if (keyCountRef.current % 3 === 0) {
      luciaRef.current?.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(3px)' }, { transform: 'translateY(0)' }],
        { duration: 280, easing: 'ease-out' }
      );
    }
  };

  // Which drawing to show.
  const lying = mood === 'idle' && activity === 'write';
  const seatedKey: keyof typeof SEATED =
    mood !== 'idle'
      ? mood
      : activity === 'hug'
        ? 'hug'
        : activity === 'eggtart'
          ? 'eggtart'
          : blink && gaze === 'front'
            ? 'blink'
            : gaze;
  const hidden = new Set<string>([
    ...(lying ? ['notebook'] : []),
    ...(mood === 'idle' && activity === 'hug' ? ['plush'] : []),
  ]);
  const luciaLabel =
    mood === 'think'
      ? t('home.thinking')
      : mood.startsWith('talk')
        ? t('home.talking')
        : activity
          ? t(ACTIVITY_LABEL[activity])
          : 'Lucia';

  const luciaStyle = isNarrow
    ? { left: 12, bottom: `calc(62vh + 6px)`, height: 150 }
    : {
        left: stageLeft + SEAT.left * scale,
        top: stageTop + (STAGE_H - SEAT.bottom) * scale - SEAT.height * scale,
        height: SEAT.height * scale,
      };

  return (
    <div
      className="fixed inset-0 z-[80] overflow-hidden"
      // same colour as the top edge of the room art, so the wall continues seamlessly above it
      style={{ background: night ? '#D2B49A' : '#F4E6D2' }}
      role="dialog"
      aria-label={t('home.aria')}
    >
      <img
        src={night ? '/home/room-night.webp' : '/home/room-day.webp'}
        alt=""
        draggable={false}
        className="pointer-events-none absolute max-w-none select-none"
        style={{ left: stageLeft, top: stageTop, width: stageW, height: stageH }}
      />

      {/* Clickable props around the room (wide screens only; on phones the room is cropped) */}
      {!isNarrow &&
        PROPS.filter((p) => !hidden.has(p.id)).map((p) => {
          const w = p.width * scale;
          const hgt = w * p.aspect;
          const left = stageLeft + p.left * scale;
          const top = stageTop + p.bottom * scale - hgt;
          const active = hoverProp === p.id || (pointLaptop && settled && !hoverProp && p.id === 'laptop');
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${tx(p.label, lang)}: ${tx(p.question, lang)}`}
              onMouseEnter={() => setHoverProp(p.id)}
              onMouseLeave={() => setHoverProp((cur) => (cur === p.id ? null : cur))}
              onFocus={() => setHoverProp(p.id)}
              onBlur={() => setHoverProp((cur) => (cur === p.id ? null : cur))}
              onClick={() => settled && !isThinking && submit(tx(p.question, lang))}
              className="group absolute p-0 focus:outline-none"
              // a raised prop's question floats above the chat bubble, so it is never half hidden
              style={{ left, top, width: w, height: hgt, zIndex: active ? 30 : undefined }}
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
                <span className={`liquid-glass-pill pointer-events-none absolute -top-8 whitespace-nowrap ${left < 90 ? 'left-0' : left + w > vw - 140 ? 'right-0' : 'left-1/2 -translate-x-1/2'} rounded-full px-2.5 py-1 text-[11px] font-medium text-stone-700`}
                  style={left < 90 ? { marginLeft: Math.max(0, 10 - left) } : undefined}
                >
                  {tx(p.question, lang)}
                </span>
              )}
            </button>
          );
        })}

      {/* Her corner: tray, notebook and egg tarts */}
      {!isNarrow &&
        CORNER.filter((c) => !hidden.has(c.id)).map((c) => {
          const w = c.width * scale;
          const hgt = w * c.aspect;
          return (
            <img
              key={c.id}
              src={`/home/props/${c.id}.webp`}
              alt=""
              draggable={false}
              className="pointer-events-none absolute select-none drop-shadow-[0_2px_2px_rgba(43,35,32,0.08)]"
              style={{ left: stageLeft + c.left * scale, top: stageTop + c.bottom * scale - hgt, width: w, height: hgt }}
            />
          );
        })}

      {/* Lucia */}
      {lying && !isNarrow ? (
        <img
          src="/pet/lie-write.webp"
          alt={luciaLabel}
          draggable={false}
          className="pet-anim animate-pet-sway-soft pointer-events-none absolute w-auto select-none drop-shadow-[0_3px_4px_rgba(43,35,32,0.12)]"
          style={{
            left: stageLeft + LIE.left * scale,
            top: stageTop + LIE.bottom * scale - LIE.height * scale,
            height: LIE.height * scale,
          }}
        />
      ) : (
        <div ref={luciaRef} className="pointer-events-none absolute" style={luciaStyle}>
          <img
            src={SEATED[seatedKey]}
            alt={luciaLabel}
            draggable={false}
            className={`pet-anim h-full w-auto select-none drop-shadow-[0_3px_4px_rgba(43,35,32,0.12)] ${
              turning ? 'animate-pet-turn-in' : arriving ? 'opacity-0' : 'animate-pet-sway-soft'
            }`}
          />
        </div>
      )}

      {/* Chat: a giant version of her speech-bubble hair clip, drawn in the room's own style */}
      <div
        className={`absolute isolate flex flex-col text-[#2B2320] transition-all duration-500 ${
          settled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
        style={
          isNarrow
            ? { left: 12, right: 12, bottom: 12, height: '62vh' }
            : { left: bubbleLeft, width: bubbleWidth, top: bubbleTop, height: bubbleHeight }
        }
      >
        {/* The bubble itself sits on its own layer, so the tail can be drawn over its outline */}
        <div className="absolute inset-0 -z-10 rounded-[30px] border-[2.5px] border-[#2B2320] bg-[#FFFBF3] shadow-[0_6px_0_rgba(43,35,32,0.14)]" />
        {/* Tail pointing down-left at Lucia: it opens into the bubble and its outline meets the border */}
        {!isNarrow && (
          <svg
            aria-hidden="true"
            width="44"
            height="46"
            viewBox="0 0 44 46"
            className="pointer-events-none absolute -z-10 overflow-visible"
            style={{ left: -40, bottom: 54 }}
          >
            <path d="M44 4 C32 10, 20 22, 2 42 C18 40, 32 32, 44 26 Z" fill="#FFFBF3" />
            <path
              d="M42.5 4.6 C32 10, 20 22, 2 42 C18 40, 32 32, 42.5 26.6"
              fill="none"
              stroke="#2B2320"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        )}

        <div className="flex items-center justify-between gap-3 px-6 pb-2 pt-5">
          <div className="flex min-w-0 items-center gap-2">
            <ClipIcon className="h-6 w-7" />
            <div className="min-w-0">
              <div className="text-[15px] font-bold tracking-[-0.01em]">Lucia</div>
              <div className="truncate text-[11.5px] text-[#2B2320]/55">
                {night ? t('home.subNight') : t('home.subDay')}
              </div>
            </div>
          </div>
          <button
            onClick={onLeave}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#2B2320] bg-[#F6EFE3] px-3 py-1 text-[12px] font-semibold transition hover:-translate-y-0.5 hover:bg-[#F3E2C7]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('home.leave')}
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
          // Scrolls sideways inside the bubble (not out to its border); the soft fade on the right says there is more.
          <div
            className="no-scrollbar mx-5 mb-2 flex gap-1.5 overflow-x-auto"
            style={{
              maskImage: 'linear-gradient(to right, #000 calc(100% - 28px), transparent)',
              WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 28px), transparent)',
            }}
          >
            {quickPrompts.map((p) => (
              <button
                key={p}
                onClick={() => submit(p)}
                className="shrink-0 whitespace-nowrap rounded-full border-2 border-[#2B2320]/80 bg-[#F6EFE3] px-2.5 py-1 text-[12px] last:mr-6"
              >
                {p}
              </button>
            ))}
          </div>
        ) : (
          <div className="px-6 pb-2 text-[12px] text-[#2B2320]/50">{t('home.hint')}</div>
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
            onChange={(e) => {
              setInput(e.target.value);
              onType();
            }}
            onCompositionUpdate={onType}
            onFocus={() => payAttention('right')}
            onPointerDown={() => payAttention('right')}
            placeholder={t('home.placeholder')}
            className="flex-1 bg-transparent text-[14px] placeholder:text-[#2B2320]/40 focus:outline-none"
          />
          <button
            type="submit"
            aria-label={t('home.send')}
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#2B2320] bg-[#2F5DA8] text-white transition hover:-translate-y-0.5"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
