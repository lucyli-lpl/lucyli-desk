import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, Sparkles, X } from 'lucide-react';
import {
  generatePersonaReply,
  PINLU_PERSONA,
  type BotReply,
} from '../data/persona';

type PetMood = 'idle' | 'walk' | 'sleep' | 'drag' | 'happy' | 'think' | 'shy';
type PetSkin = 'mochi' | 'cat' | 'doodle';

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

const PET_FLOOR_OFFSET = 104;

const SKIN_OPTIONS: Array<{ id: PetSkin; label: string }> = [
  { id: 'mochi', label: '① 奶油团子' },
  { id: 'cat', label: '② 奶油小猫' },
  { id: 'doodle', label: '③ 涂鸦小人' },
];

export function DeskPetAgent({ bootFinished, onOpenApp }: DeskPetAgentProps) {
  const [skin, setSkin] = useState<PetSkin>('mochi');
  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(40, window.innerWidth - 170) : 1060,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - PET_FLOOR_OFFSET) : 630,
  }));
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [mood, setMood] = useState<PetMood>('idle');
  const [isBlinking, setIsBlinking] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [microToast, setMicroToast] = useState<string | null>(null);

  const [showGreeting, setShowGreeting] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: PINLU_PERSONA.greeting,
    },
  ]);

  const petRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastInteractRef = useRef(Date.now());
  const petStrokeCountRef = useRef(0);
  const lastStrokeXRef = useRef<number | null>(null);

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

  const triggerToast = (text: string, duration = 2200) => {
    setMicroToast(text);
    setTimeout(() => {
      setMicroToast((cur) => (cur === text ? null : cur));
    }, duration);
  };

  useEffect(() => {
    if (!bootFinished) return;
    const timer = setTimeout(() => {
      setMood('happy');
      setShowGreeting(true);
      setTimeout(() => {
        setMood((m) => (m === 'happy' ? 'idle' : m));
      }, 1400);
    }, 1200);
    return () => clearTimeout(timer);
  }, [bootFinished]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (moodRef.current === 'sleep' || moodRef.current === 'drag') return;
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 130);
    }, 3400);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const decisionTimer = setInterval(() => {
      if (dragRef.current || chatOpenRef.current || isThinking) return;
      const idleMs = Date.now() - lastInteractRef.current;

      if (idleMs > 18000 && moodRef.current === 'idle') {
        setMood('sleep');
        walkTargetRef.current = null;
        return;
      }

      if (moodRef.current === 'sleep') return;

      if (moodRef.current === 'idle' && Math.random() < 0.55) {
        const w = window.innerWidth;
        const margin = 48;
        const nextX = margin + Math.random() * Math.max(120, w - margin * 2 - 90);
        if (Math.abs(nextX - posRef.current.x) > 55) {
          walkTargetRef.current = nextX;
          setFacing(nextX < posRef.current.x ? 'left' : 'right');
          setMood('walk');
        }
      }
    }, 3600);

    let rafId = 0;
    const step = () => {
      if (moodRef.current === 'walk' && walkTargetRef.current !== null && !dragRef.current) {
        const curX = posRef.current.x;
        const target = walkTargetRef.current;
        const diff = target - curX;
        const speed = 1.25;
        if (Math.abs(diff) <= speed) {
          setPos((p) => ({ ...p, x: target }));
          walkTargetRef.current = null;
          setMood('idle');
        } else {
          setPos((p) => ({
            ...p,
            x: p.x + Math.sign(diff) * speed,
          }));
        }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      clearInterval(decisionTimer);
      cancelAnimationFrame(rafId);
    };
  }, [isThinking]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (dragRef.current) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 6) {
          dragRef.current.moved = true;
          walkTargetRef.current = null;
          if (moodRef.current !== 'drag') setMood('drag');
        }
        setPos({
          x: Math.max(20, Math.min(window.innerWidth - 96, dragRef.current.origX + dx)),
          y: Math.max(52, Math.min(window.innerHeight - PET_FLOOR_OFFSET, dragRef.current.origY + dy)),
        });
      }

      if (petRef.current) {
        const rect = petRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
        const dist = Math.min(2.6, Math.hypot(e.clientX - cx, e.clientY - cy) / 95);
        setEyeOffset({
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
        });
      }
    };

    const onPointerUp = () => {
      if (!dragRef.current) return;
      const wasMoved = dragRef.current.moved;
      dragRef.current = null;
      lastInteractRef.current = Date.now();

      if (!wasMoved) {
        setShowGreeting(false);
        setChatOpen((v) => !v);
        setMood('happy');
        setTimeout(() => setMood((m) => (m === 'happy' ? 'idle' : m)), 900);
      } else {
        const floorY = window.innerHeight - PET_FLOOR_OFFSET;
        if (posRef.current.y > floorY - 120) {
          setPos((p) => ({ ...p, y: floorY }));
        }
        setMood('shy');
        triggerToast('呼…差点被拎飞了 🐾');
        setTimeout(() => setMood((m) => (m === 'shy' ? 'idle' : m)), 1300);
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

  const askQuestion = (text: string) => {
    const clean = text.trim();
    if (!clean || isThinking) return;
    lastInteractRef.current = Date.now();
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setInput('');
    setIsThinking(true);
    setMood('think');

    setTimeout(() => {
      const reply = generatePersonaReply(clean);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: 'bot', text: reply.text, action: reply.action },
      ]);
      setIsThinking(false);
      setMood('happy');
      setTimeout(() => setMood((m) => (m === 'happy' ? 'idle' : m)), 1200);
    }, 460);
  };

  const handleHeadPetting = (e: React.MouseEvent) => {
    if (dragRef.current) return;
    lastInteractRef.current = Date.now();
    if (mood === 'sleep') {
      setMood('idle');
      triggerToast('嗯？醒啦～');
      return;
    }
    if (lastStrokeXRef.current !== null && Math.abs(e.clientX - lastStrokeXRef.current) > 10) {
      petStrokeCountRef.current += 1;
      if (petStrokeCountRef.current >= 5) {
        petStrokeCountRef.current = 0;
        setMood('happy');
        triggerToast('蹭蹭～点我聊聊 Pinlu 吧 ✨');
        setTimeout(() => setMood((m) => (m === 'happy' ? 'idle' : m)), 1400);
      }
    }
    lastStrokeXRef.current = e.clientX;
  };

  const openLeft = pos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 600);
  const openAbove = pos.y > 410;
  const isWalking = mood === 'walk';
  const isDragging = mood === 'drag';
  const isSleeping = mood === 'sleep';
  const isHappy = mood === 'happy';
  const isShy = mood === 'shy';
  const isThink = mood === 'think';

  const ex = facing === 'right' ? -eyeOffset.x : eyeOffset.x;
  const ey = isThink ? -2 : eyeOffset.y;

  const renderFace = (cy: number, leftX: number, rightX: number, mouthY: number) => {
    if (isDragging) {
      return (
        <>
          <path
            d={`M${leftX - 3} ${cy - 3} L${leftX + 2} ${cy} L${leftX - 3} ${cy + 3}`}
            stroke="#1c1917"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${rightX + 3} ${cy - 3} L${rightX - 2} ${cy} L${rightX + 3} ${cy + 3}`}
            stroke="#1c1917"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={(leftX + rightX) / 2} cy={mouthY} r="2.2" stroke="#1c1917" strokeWidth="1.8" />
        </>
      );
    }
    if (isSleeping) {
      return (
        <>
          <path d={`M${leftX - 3} ${cy + 1} Q${leftX} ${cy + 3.5} ${leftX + 3} ${cy + 1}`} stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
          <path d={`M${rightX - 3} ${cy + 1} Q${rightX} ${cy + 3.5} ${rightX + 3} ${cy + 1}`} stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
          <path d={`M${(leftX + rightX) / 2 - 2} ${mouthY} Q${(leftX + rightX) / 2} ${mouthY + 1.5} ${(leftX + rightX) / 2 + 2} ${mouthY}`} stroke="#1c1917" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    }
    if (isHappy) {
      return (
        <>
          <path d={`M${leftX - 3} ${cy + 1} Q${leftX} ${cy - 3} ${leftX + 3} ${cy + 1}`} stroke="#1c1917" strokeWidth="2.1" strokeLinecap="round" />
          <path d={`M${rightX - 3} ${cy + 1} Q${rightX} ${cy - 3} ${rightX + 3} ${cy + 1}`} stroke="#1c1917" strokeWidth="2.1" strokeLinecap="round" />
          <path d={`M${(leftX + rightX) / 2 - 3.5} ${mouthY - 0.5} Q${(leftX + rightX) / 2} ${mouthY + 3} ${(leftX + rightX) / 2 + 3.5} ${mouthY - 0.5}`} stroke="#1c1917" strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    }
    if (isBlinking) {
      return (
        <>
          <path d={`M${leftX - 3} ${cy} H${leftX + 3}`} stroke="#1c1917" strokeWidth="2.1" strokeLinecap="round" />
          <path d={`M${rightX - 3} ${cy} H${rightX + 3}`} stroke="#1c1917" strokeWidth="2.1" strokeLinecap="round" />
          <path d={`M${(leftX + rightX) / 2 - 2.5} ${mouthY} Q${(leftX + rightX) / 2} ${mouthY + 1.8} ${(leftX + rightX) / 2 + 2.5} ${mouthY}`} stroke="#1c1917" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    }
    return (
      <>
        <circle cx={leftX + ex} cy={cy + ey} r="2.7" fill="#1c1917" />
        <circle cx={rightX + ex} cy={cy + ey} r="2.7" fill="#1c1917" />
        <circle cx={leftX - 0.9 + ex * 0.6} cy={cy - 1 + ey * 0.6} r="0.9" fill="#ffffff" />
        <circle cx={rightX - 0.9 + ex * 0.6} cy={cy - 1 + ey * 0.6} r="0.9" fill="#ffffff" />
        {isThink ? (
          <path d={`M${(leftX + rightX) / 2 - 2} ${mouthY} H${(leftX + rightX) / 2 + 2.5}`} stroke="#1c1917" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d={`M${(leftX + rightX) / 2 - 3} ${mouthY - 0.5} Q${(leftX + rightX) / 2} ${mouthY + 2.2} ${(leftX + rightX) / 2 + 3} ${mouthY - 0.5}`} stroke="#1c1917" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </>
    );
  };

  const animClass = isDragging
    ? 'animate-pet-dangle'
    : isWalking
      ? 'animate-pet-walk'
      : 'animate-pet-breathe';

  return (
    <>
      {/* Temporary Skin Switcher Pill (Top-Right under MenuBar) for comparing all 3 prototypes */}
      <div className="liquid-glass-pill fixed right-4 top-11 z-40 flex items-center gap-1 rounded-full p-1 text-[11px]">
        <span className="px-2 text-[10px] font-medium text-stone-400">桌宠原型</span>
        {SKIN_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            onClick={() => {
              setSkin(opt.id);
              setMood('happy');
              setTimeout(() => setMood('idle'), 900);
            }}
            className={`rounded-full px-2.5 py-1 font-medium transition ${
              skin === opt.id
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:bg-black/[0.05]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div
        style={{ left: pos.x, top: pos.y }}
        className={`fixed transition-[top] duration-300 ease-out ${
          isDragging ? 'z-[70]' : 'z-40'
        }`}
      >
        {/* Micro status toast */}
        {microToast && !chatOpen && !showGreeting && (
          <div
            className={`liquid-glass-pill pointer-events-none absolute -top-9 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium text-stone-700 ${
              openLeft ? 'right-0' : 'left-0'
            }`}
          >
            {microToast}
          </div>
        )}

        {/* First-visit Proactive Greeting Bubble */}
        {showGreeting && !chatOpen && (
          <div
            onClick={() => {
              setShowGreeting(false);
              setChatOpen(true);
            }}
            className={`liquid-glass absolute bottom-[88px] w-64 rounded-2xl p-3.5 text-left transition-all duration-300 ${
              openLeft ? 'right-0' : 'left-0'
            }`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-800">
                <Sparkles className="h-3 w-3 text-amber-500" />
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
            <div className="mt-2 text-[11px] font-medium text-amber-700">点我开聊 · 也可以拎起我 🐾</div>
          </div>
        )}

        {/* Expanded Liquid Glass Agent Bot Chat Panel */}
        {chatOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`liquid-glass absolute flex h-[400px] w-[328px] flex-col overflow-hidden rounded-[22px] ${
              openLeft ? 'right-0' : 'left-0'
            } ${openAbove ? 'bottom-[90px]' : 'top-[90px]'}`}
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

        {/* Living Desk Pet Body (3 switchable prototypes) */}
        <div
          ref={petRef}
          onMouseMove={handleHeadPetting}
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
          className="group relative flex h-[78px] w-[78px] select-none touch-none items-end justify-center"
        >
          {isSleeping && (
            <div className="pointer-events-none absolute -top-3 right-1 font-serif text-[12px] font-semibold italic text-stone-400">
              <span className="animate-pet-zzz inline-block">z</span>
              <span className="animate-pet-zzz ml-0.5 inline-block text-[14px] [animation-delay:700ms]">
                Z
              </span>
            </div>
          )}

          {isHappy && (
            <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-[13px] animate-bounce">
              ✨
            </div>
          )}

          {/* Ground shadow */}
          <div
            className={`pointer-events-none absolute bottom-0.5 h-2.5 rounded-full bg-stone-900/12 blur-[3px] transition-all ${
              isDragging ? 'w-7 opacity-35' : isSleeping ? 'w-14 opacity-75' : 'w-11 opacity-70'
            }`}
          />

          {/* PROTOTYPE 1: 奶油云朵小幽灵/团子 (No ears, soft cloud silhouette, tiny blush) */}
          {skin === 'mochi' && (
            <svg
              width="74"
              height="72"
              viewBox="0 0 74 72"
              fill="none"
              style={{ transform: facing === 'right' ? 'scaleX(-1)' : 'scaleX(1)' }}
              className={`relative overflow-visible transition-transform duration-200 ${animClass}`}
            >
              {/* Soft translucent aura */}
              <ellipse cx="37" cy="40" rx="26" ry="22" fill="#fef3c7" opacity="0.35" />
              {/* Little stubby feet */}
              <g className={isWalking || isDragging ? 'animate-pet-leg-l' : ''}>
                <ellipse cx="28" cy="59" rx="4.2" ry="3.2" fill="#fffdf8" stroke="#292524" strokeWidth="2" />
              </g>
              <g className={isWalking || isDragging ? 'animate-pet-leg-r' : ''}>
                <ellipse cx="46" cy="59" rx="4.2" ry="3.2" fill="#fffdf8" stroke="#292524" strokeWidth="2" />
              </g>
              {/* Round cloud-mochi body */}
              <path
                d={
                  isSleeping
                    ? 'M14 44 C14 26, 23 19, 37 19 C51 19, 60 26, 60 44 C60 55, 51 59, 37 59 C23 59, 14 55, 14 44 Z'
                    : 'M15 39 C15 20, 24 12, 37 12 C50 12, 59 20, 59 39 C59 53, 51 57, 37 57 C23 57, 15 53, 15 39 Z'
                }
                fill="#fffefb"
                stroke="#292524"
                strokeWidth="2.2"
              />
              {/* Tiny sprout on head */}
              <path d="M37 12 C37 7, 42 5, 44 8 C41 10, 39 11, 37 12 Z" fill="#86efac" stroke="#292524" strokeWidth="1.6" strokeLinejoin="round" />
              {/* Warm blush */}
              <ellipse cx="23.5" cy="41" rx="3.6" ry="2" fill="#fda4af" opacity={isShy || isHappy ? '0.65' : '0.35'} />
              <ellipse cx="50.5" cy="41" rx="3.6" ry="2" fill="#fda4af" opacity={isShy || isHappy ? '0.65' : '0.35'} />
              {renderFace(36, 28, 46, 42)}
            </svg>
          )}

          {/* PROTOTYPE 2: 极简奶油小猫 (Warm cream cat with ears, collar & wagging tail) */}
          {skin === 'cat' && (
            <svg
              width="74"
              height="72"
              viewBox="0 0 74 72"
              fill="none"
              style={{ transform: facing === 'right' ? 'scaleX(-1)' : 'scaleX(1)' }}
              className={`relative overflow-visible transition-transform duration-200 ${animClass}`}
            >
              {/* Long expressive cat tail */}
              <path
                d="M17 48 C 6 46, 4 31, 13 27 C 16 26, 18 29, 15 32"
                stroke="#1c1917"
                strokeWidth="2.6"
                strokeLinecap="round"
                className={isSleeping ? '' : 'animate-pet-tail'}
              />
              <g className={isWalking || isDragging ? 'animate-pet-leg-l' : ''}>
                <ellipse cx="27" cy="59" rx="4.5" ry="3.6" fill="#fef7ec" stroke="#1c1917" strokeWidth="2.2" />
              </g>
              <g className={isWalking || isDragging ? 'animate-pet-leg-r' : ''}>
                <ellipse cx="47" cy="59" rx="4.5" ry="3.6" fill="#fef7ec" stroke="#1c1917" strokeWidth="2.2" />
              </g>
              {/* Cat silhouette */}
              <path
                d="M17 39 C17 24, 21 15, 23 9 L31 19 C34.5 18, 39.5 18, 43 19 L51 9 C53 15, 57 24, 57 39 C57 53, 49 57, 37 57 C25 57, 17 53, 17 39 Z"
                fill="#fef9f0"
                stroke="#1c1917"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Forehead tabby stripes */}
              <path d="M37 19 V23 M33.5 19.5 L34.2 22.5 M40.5 19.5 L39.8 22.5" stroke="#d6b896" strokeWidth="2" strokeLinecap="round" />
              <path d="M23.5 14 L28 19.5 L21.5 20.5 Z" fill="#fed7aa" />
              <path d="M50.5 14 L46 19.5 L52.5 20.5 Z" fill="#fed7aa" />
              {/* Whiskers */}
              <path d="M13 38 H19 M14 42 H19.5 M55 38 H61 M54.5 42 H60" stroke="#1c1917" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
              <ellipse cx="24" cy="41.5" rx="3.2" ry="1.8" fill="#fb7185" opacity={isShy || isHappy ? '0.6' : '0.32'} />
              <ellipse cx="50" cy="41.5" rx="3.2" ry="1.8" fill="#fb7185" opacity={isShy || isHappy ? '0.6' : '0.32'} />
              {renderFace(36, 28, 46, 42)}
            </svg>
          )}

          {/* PROTOTYPE 3: Notion 杂志手绘涂鸦小人 (Editorial ink-line character with bob hair & tiny coffee) */}
          {skin === 'doodle' && (
            <svg
              width="74"
              height="74"
              viewBox="0 0 74 74"
              fill="none"
              style={{ transform: facing === 'right' ? 'scaleX(-1)' : 'scaleX(1)' }}
              className={`relative overflow-visible transition-transform duration-200 ${animClass}`}
            >
              {/* Dangling / walking stick legs */}
              <g className={isWalking || isDragging ? 'animate-pet-leg-l' : ''}>
                <path d="M31 54 L29 64 L25 64" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <g className={isWalking || isDragging ? 'animate-pet-leg-r' : ''}>
                <path d="M43 54 L45 64 L49 64" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              {/* Minimalist sweater torso */}
              <path
                d="M25 43 C25 39, 49 39, 49 43 L51 55 C51 57, 23 57, 23 55 Z"
                fill="#1c1917"
              />
              {/* Tiny waving arm */}
              <path
                d={isHappy ? 'M50 45 L61 36' : 'M50 45 L58 50'}
                stroke="#1c1917"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path d="M24 45 L17 50" stroke="#1c1917" strokeWidth="2.3" strokeLinecap="round" />
              {/* Editorial bob-cut hair silhouette */}
              <path
                d="M17 29 C17 13, 25 8, 37 8 C49 8, 57 13, 57 29 C57 38, 53 42, 49 42 L25 42 C21 42, 17 38, 17 29 Z"
                fill="#1c1917"
              />
              {/* Clean cream face inside bob hair */}
              <ellipse cx="37" cy="29" rx="14.5" ry="13.5" fill="#fffdf7" stroke="#1c1917" strokeWidth="2.1" />
              {/* Bangs */}
              <path d="M23 23 Q30 16 37 22 Q44 17 51 23" fill="#1c1917" />
              {/* Subtle blush */}
              <ellipse cx="26.5" cy="33" rx="2.8" ry="1.5" fill="#fb7185" opacity={isShy || isHappy ? '0.65' : '0.35'} />
              <ellipse cx="47.5" cy="33" rx="2.8" ry="1.5" fill="#fb7185" opacity={isShy || isHappy ? '0.65' : '0.35'} />
              {renderFace(29.5, 31, 43, 35)}
            </svg>
          )}
        </div>
      </div>
    </>
  );
}
