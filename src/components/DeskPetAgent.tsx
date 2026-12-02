import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, X } from 'lucide-react';
import {
  generatePersonaReply,
  PINLU_PERSONA,
  type BotReply,
} from '../data/persona';

/**
 * mini Lucy desk pet.
 *
 * Sprites live in /public/pet (exported from the mascot-character-design skill).
 * Behaviour is a small state machine (PetMood). On top of it, a "daily routine"
 * driven by Shanghai time decides what she does when left alone:
 * morning run, desk work, writing at night, sleeping after midnight.
 */

type PetMood = 'idle' | 'walk' | 'sleep' | 'drag' | 'happy' | 'think' | 'talk' | 'activity';
type SpriteKey = 'idle' | 'talk' | 'laptop' | 'sleep' | 'drag' | 'desk' | 'night' | 'run';
type RoutineScene = 'run' | 'desk' | 'night' | 'sleep';

interface Message {
  id: string;
  role: 'bot' | 'user';
  text: string;
  action?: BotReply['action'];
}

interface DeskPetAgentProps {
  bootFinished: boolean;
  onOpenApp: (id: string) => void;
}

/** Display height (px) per sprite; widths follow each image's aspect ratio. */
const SPRITES: Record<SpriteKey, { src: string; height: number }> = {
  idle: { src: '/pet/idle.webp', height: 124 },
  talk: { src: '/pet/talk.webp', height: 124 },
  laptop: { src: '/pet/laptop.webp', height: 102 },
  sleep: { src: '/pet/sleep.webp', height: 90 },
  drag: { src: '/pet/drag.webp', height: 126 },
  desk: { src: '/pet/desk.webp', height: 132 },
  night: { src: '/pet/night.webp', height: 132 },
  run: { src: '/pet/run.webp', height: 112 },
};

const BOX_W = 150;
const BOX_H = 140;
const PET_FLOOR_OFFSET = BOX_H + 22;
const IDLE_SLEEP_MS = 30000;
const ACTIVITY_MS = 18000;

interface Routine {
  scene: RoutineScene;
  label: string;
}

function shanghaiHour(): number {
  const h = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(new Date());
  return Number(h);
}

function getRoutine(): Routine {
  const h = shanghaiHour();
  if (h >= 7 && h < 9) return { scene: 'run', label: '上海的早上，Pinlu 一般在晨跑' };
  if (h >= 9 && h < 19) return { scene: 'desk', label: '工作时间，她在搭 agent、画流程图' };
  if (h >= 19) return { scene: 'night', label: '晚上是她写小说的时间' };
  return { scene: 'sleep', label: '上海已经很晚了，她睡着了' };
}

/** The three short orange strokes from the mascot style spec. */
function EmphasisMarks({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      className={`pet-marks pointer-events-none absolute top-1 ${side === 'right' ? 'right-2' : 'left-2 -scale-x-100'}`}
    >
      <path d="M4 12 L9 10.5" stroke="#F0892E" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M6 5 L10 8" stroke="#F0892E" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M12 2.5 L12.6 7" stroke="#F0892E" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function DeskPetAgent({ bootFinished, onOpenApp }: DeskPetAgentProps) {
  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(40, window.innerWidth - BOX_W - 60) : 1040,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - PET_FLOOR_OFFSET) : 600,
  }));
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [mood, setMood] = useState<PetMood>('idle');
  const [routine, setRoutine] = useState<Routine>(() => getRoutine());
  const [microToast, setMicroToast] = useState<string | null>(null);

  const [showGreeting, setShowGreeting] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'bot', text: PINLU_PERSONA.greeting },
  ]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastInteractRef = useRef(Date.now());
  const petStrokeCountRef = useRef(0);
  const lastStrokeXRef = useRef<number | null>(null);
  const activityTimerRef = useRef<number | null>(null);
  const moodTimerRef = useRef<number | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const walkTargetRef = useRef<number | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const routineRef = useRef(routine);
  routineRef.current = routine;

  const triggerToast = (text: string, duration = 2600) => {
    setMicroToast(text);
    window.setTimeout(() => {
      setMicroToast((cur) => (cur === text ? null : cur));
    }, duration);
  };

  /** Show a mood briefly, then fall back to idle (unless something else took over). */
  const flashMood = (next: PetMood, ms: number) => {
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    setMood(next);
    moodTimerRef.current = window.setTimeout(() => {
      setMood((m) => (m === next ? 'idle' : m));
    }, ms);
  };

  const stopActivity = () => {
    if (activityTimerRef.current) {
      window.clearTimeout(activityTimerRef.current);
      activityTimerRef.current = null;
    }
  };

  // Preload every sprite so state changes never flash an empty frame.
  useEffect(() => {
    Object.values(SPRITES).forEach(({ src }) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  // Re-check the routine every minute (the visitor may stay across an hour boundary).
  useEffect(() => {
    const t = window.setInterval(() => setRoutine(getRoutine()), 60000);
    return () => window.clearInterval(t);
  }, []);

  // Greeting after the boot splash.
  useEffect(() => {
    if (!bootFinished) return;
    const timer = window.setTimeout(() => {
      flashMood('happy', 1600);
      setShowGreeting(true);
    }, 1200);
    // Don't let the greeting linger over the desktop forever.
    const hide = window.setTimeout(() => setShowGreeting(false), 14000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hide);
    };
  }, [bootFinished]);

  // Autonomous behaviour: wander, do the routine activity, fall asleep.
  useEffect(() => {
    const decisionTimer = window.setInterval(() => {
      if (dragRef.current || chatOpenRef.current || isThinking) return;
      const idleMs = Date.now() - lastInteractRef.current;
      const r = routineRef.current;
      const m = moodRef.current;

      // Late at night in Shanghai she dozes off much sooner.
      const sleepAfter = r.scene === 'sleep' ? 9000 : IDLE_SLEEP_MS;
      if (idleMs > sleepAfter && (m === 'idle' || m === 'activity')) {
        stopActivity();
        walkTargetRef.current = null;
        setMood('sleep');
        return;
      }
      if (m !== 'idle') return;

      // Desk work or night writing, depending on the hour.
      if ((r.scene === 'desk' || r.scene === 'night') && Math.random() < 0.3) {
        setMood('activity');
        triggerToast(r.label, 3200);
        stopActivity();
        activityTimerRef.current = window.setTimeout(() => {
          setMood((cur) => (cur === 'activity' ? 'idle' : cur));
        }, ACTIVITY_MS);
        return;
      }

      // Otherwise wander along the floor (jogging in the morning).
      if (Math.random() < 0.5) {
        const w = window.innerWidth;
        const margin = 48;
        const nextX = margin + Math.random() * Math.max(120, w - margin * 2 - BOX_W);
        if (Math.abs(nextX - posRef.current.x) > 60) {
          walkTargetRef.current = nextX;
          setFacing(nextX < posRef.current.x ? 'left' : 'right');
          setMood('walk');
        }
      }
    }, 3600);

    let rafId = 0;
    const step = () => {
      if (moodRef.current === 'walk' && walkTargetRef.current !== null && !dragRef.current) {
        const target = walkTargetRef.current;
        const diff = target - posRef.current.x;
        const speed = routineRef.current.scene === 'run' ? 2.6 : 1.1;
        if (Math.abs(diff) <= speed) {
          setPos((p) => ({ ...p, x: target }));
          walkTargetRef.current = null;
          setMood('idle');
        } else {
          setPos((p) => ({ ...p, x: p.x + Math.sign(diff) * speed }));
        }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      window.clearInterval(decisionTimer);
      cancelAnimationFrame(rafId);
    };
  }, [isThinking]);

  // Drag and drop.
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        dragRef.current.moved = true;
        walkTargetRef.current = null;
        stopActivity();
        if (moodRef.current !== 'drag') setMood('drag');
      }
      setPos({
        x: Math.max(12, Math.min(window.innerWidth - BOX_W, dragRef.current.origX + dx)),
        y: Math.max(52, Math.min(window.innerHeight - PET_FLOOR_OFFSET, dragRef.current.origY + dy)),
      });
    };

    const onPointerUp = () => {
      if (!dragRef.current) return;
      const wasMoved = dragRef.current.moved;
      dragRef.current = null;
      lastInteractRef.current = Date.now();

      if (!wasMoved) {
        // A click: wake up / interrupt the activity and toggle the chat.
        stopActivity();
        setShowGreeting(false);
        setChatOpen((v) => !v);
        flashMood('happy', 1100);
      } else {
        // She always drops back to the floor (the container animates `top`).
        const floorY = window.innerHeight - PET_FLOOR_OFFSET;
        setPos((p) => ({ ...p, y: floorY }));
        flashMood('happy', 1300);
        triggerToast('呼，差点被拎飞了');
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, chatOpen]);

  useEffect(
    () => () => {
      stopActivity();
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    },
    []
  );

  const askQuestion = (text: string) => {
    const clean = text.trim();
    if (!clean || isThinking) return;
    lastInteractRef.current = Date.now();
    stopActivity();
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setInput('');
    setIsThinking(true);
    setMood('think');

    window.setTimeout(() => {
      const reply = generatePersonaReply(clean);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: 'bot', text: reply.text, action: reply.action },
      ]);
      setIsThinking(false);
      flashMood('talk', 1800);
    }, 520);
  };

  /** Stroking her (moving the cursor back and forth over her) makes her happy; hovering wakes her. */
  const handlePetting = (e: React.MouseEvent) => {
    if (dragRef.current) return;
    lastInteractRef.current = Date.now();
    if (mood === 'sleep') {
      flashMood('happy', 1200);
      triggerToast('嗯？醒啦');
      return;
    }
    if (lastStrokeXRef.current !== null && Math.abs(e.clientX - lastStrokeXRef.current) > 10) {
      petStrokeCountRef.current += 1;
      if (petStrokeCountRef.current >= 6) {
        petStrokeCountRef.current = 0;
        stopActivity();
        flashMood('happy', 1500);
        triggerToast('蹭蹭，点我聊聊 Pinlu 吧');
      }
    }
    lastStrokeXRef.current = e.clientX;
  };

  // ----- derived view state -----
  const sprite: SpriteKey = (() => {
    switch (mood) {
      case 'drag':
        return 'drag';
      case 'sleep':
        return 'sleep';
      case 'think':
        return 'laptop';
      case 'talk':
        return 'talk';
      case 'activity':
        return routine.scene === 'night' ? 'night' : 'desk';
      case 'walk':
        return routine.scene === 'run' ? 'run' : 'idle';
      default:
        return 'idle';
    }
  })();

  // Only the side-view run sprite has a direction; it faces right natively.
  const flip = sprite === 'run' && facing === 'left';

  const animClass =
    mood === 'drag'
      ? 'animate-pet-dangle'
      : mood === 'walk'
        ? sprite === 'run'
          ? 'animate-pet-run'
          : 'animate-pet-hop'
        : mood === 'happy'
          ? 'animate-pet-jump'
          : mood === 'sleep'
            ? 'animate-pet-breathe-slow'
            : 'animate-pet-sway';

  const openLeft = pos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 600);
  const openAbove = pos.y > 410;
  const statusLabel =
    mood === 'activity' ? routine.label : mood === 'sleep' ? '睡着了，摸摸她就会醒' : '拎起我，或者点我聊天';

  return (
    <div
      style={{ left: pos.x, top: pos.y, width: BOX_W, height: BOX_H }}
      className={`pointer-events-none fixed ${mood === 'drag' ? '' : 'transition-[top] duration-500 ease-[cubic-bezier(0.5,0,0.75,0)]'} ${
        mood === 'drag' ? 'z-[70]' : 'z-40'
      }`}
    >
      {/* Micro status toast */}
      {microToast && !chatOpen && !showGreeting && (
        <div
          className={`liquid-glass-pill absolute -top-8 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium text-stone-700 ${
            openLeft ? 'right-2' : 'left-2'
          }`}
        >
          {microToast}
        </div>
      )}

      {/* First-visit proactive greeting bubble */}
      {showGreeting && !chatOpen && (
        <div
          onClick={() => {
            setShowGreeting(false);
            setChatOpen(true);
          }}
          className={`liquid-glass pointer-events-auto absolute w-64 rounded-2xl p-3.5 text-left transition-all duration-300 ${
            openLeft ? 'right-0' : 'left-0'
          }`}
          style={{ bottom: BOX_H + 6 }}
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-800">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2F5DA8]" />
              {PINLU_PERSONA.nickname}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowGreeting(false);
              }}
              className="rounded-full p-0.5 text-stone-400 hover:bg-black/5 hover:text-stone-700"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <p className="text-[12px] leading-relaxed text-stone-700">{PINLU_PERSONA.greeting}</p>
          <div className="mt-2 text-[11px] font-medium text-[#2F5DA8]">点我开聊，也可以把我拎起来</div>
        </div>
      )}

      {/* Agent bot chat panel */}
      {chatOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`liquid-glass pointer-events-auto absolute flex h-[400px] w-[328px] flex-col overflow-hidden rounded-[22px] ${
            openLeft ? 'right-0' : 'left-0'
          }`}
          style={openAbove ? { bottom: BOX_H + 6 } : { top: BOX_H + 6 }}
        >
          <div className="flex items-center justify-between border-b border-black/[0.06] bg-white/45 px-4 py-3">
            <div>
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-stone-900">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Ask Pinlu
              </div>
              <div className="text-[10.5px] text-stone-500">
                桌宠分身 · {PINLU_PERSONA.role} @ {PINLU_PERSONA.company}
              </div>
            </div>
            <button
              onClick={() => setChatOpen(false)}
              className="rounded-full p-1 text-stone-400 hover:bg-black/[0.06] hover:text-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3 select-text">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-stone-900 text-white'
                      : 'border border-white/80 bg-white/80 text-stone-800 shadow-xs'
                  }`}
                >
                  {m.text}
                </div>
                {m.action && (
                  <button
                    onClick={() => onOpenApp(m.action!.openAppId)}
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
            <div ref={chatEndRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-black/[0.05] px-3 py-2">
            {PINLU_PERSONA.quickPrompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => askQuestion(prompt)}
                className="shrink-0 rounded-full border border-black/[0.08] bg-white/75 px-2.5 py-1 text-[11px] text-stone-700 transition hover:bg-stone-900 hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-black/[0.06] bg-white/60 px-3 py-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="问点关于 Pinlu 的事..."
              className="flex-1 bg-transparent text-[12px] text-stone-800 placeholder:text-stone-400 focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-white transition hover:bg-stone-700"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* mini Lucy */}
      <div className="absolute inset-0 flex items-end justify-center">
        {mood === 'sleep' && (
          <div className="pointer-events-none absolute right-3 top-6 font-serif text-[12px] font-semibold italic text-stone-400">
            <span className="animate-pet-zzz inline-block">z</span>
            <span className="animate-pet-zzz ml-0.5 inline-block text-[14px] [animation-delay:700ms]">Z</span>
          </div>
        )}

        {mood === 'happy' && <EmphasisMarks side={openLeft ? 'left' : 'right'} />}

        {/* Ground shadow */}
        <div
          className={`pointer-events-none absolute bottom-0 h-2.5 rounded-full bg-[#2B2320]/15 blur-[3px] transition-all duration-300 ${
            mood === 'drag' ? 'w-8 opacity-40' : mood === 'sleep' ? 'w-24 opacity-70' : 'w-16 opacity-70'
          }`}
        />

        <div
          className="relative"
          style={{ height: SPRITES[sprite].height, transform: flip ? 'scaleX(-1)' : undefined }}
        >
          <img
            key={sprite}
            src={SPRITES[sprite].src}
            alt={`mini Lucy: ${statusLabel}`}
            title={statusLabel}
            draggable={false}
            onMouseMove={handlePetting}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              lastInteractRef.current = Date.now();
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: pos.x,
                origY: pos.y,
                moved: false,
              };
            }}
            className={`pet-anim pointer-events-auto h-full w-auto select-none touch-none drop-shadow-[0_2px_3px_rgba(43,35,32,0.12)] ${animClass}`}
          />
          {/* The speech-bubble hair clip glows softly while she sleeps */}
          {mood === 'sleep' && (
            <span
              className="animate-pet-clip-glow pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: '58%', top: '20%' }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
