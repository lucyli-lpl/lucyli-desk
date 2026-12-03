import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { generatePersonaReply, PINLU_PERSONA } from '../data/persona';
import { clothSupported, runCloth } from '../lib/cloth';
import { captureDesktop, runCurtain } from '../lib/curtain';
import { LuciaHome, type HomeMessage, type HomeMood } from './LuciaHome';

/**
 * Lucia, the desk pet.
 *
 * Sprites live in /public/pet (exported from the mascot-character-design skill).
 * Behaviour is a small state machine (PetMood). On top of it, a "daily routine"
 * driven by Shanghai time decides what she does when left alone:
 * morning run, desk work, writing at night, sleeping after midnight.
 *
 * Weak interactions (greeting, petting, dragging, the routine) happen on the
 * desktop. The strong interaction, chatting, happens in Lucia's home: she pulls
 * the desktop down like a curtain to reveal it (see lib/curtain.ts).
 */

type PetMood = 'idle' | 'walk' | 'sleep' | 'drag' | 'happy' | 'activity';
type Phase = 'desk' | 'entering' | 'tearing' | 'home' | 'leaving';
type SpriteKey = 'idle' | 'sleep' | 'drag' | 'desk' | 'night' | 'run' | 'walk-a' | 'walk-pass' | 'walk-b' | 'climb' | 'crawl-a' | 'crawl-b';
type RoutineScene = 'run' | 'desk' | 'night' | 'sleep';

interface DeskPetAgentProps {
  bootFinished: boolean;
  onOpenApp: (id: string) => void;
}

/** Display height (px) per sprite; widths follow each image's aspect ratio. */
const SPRITES: Record<SpriteKey, { src: string; height: number }> = {
  idle: { src: '/pet/idle.webp', height: 124 },
  sleep: { src: '/pet/sleep.webp', height: 90 },
  drag: { src: '/pet/drag.webp', height: 126 },
  desk: { src: '/pet/desk.webp', height: 132 },
  night: { src: '/pet/night.webp', height: 132 },
  run: { src: '/pet/run.webp', height: 112 },
  'walk-a': { src: '/pet/walk-a.webp', height: 128 },
  'walk-pass': { src: '/pet/walk-pass.webp', height: 128 },
  'walk-b': { src: '/pet/walk-b.webp', height: 128 },
  // Hanging from an edge with both hands; reused for pulling herself up onto the dock.
  climb: { src: '/pet/pull.webp', height: 124 },
  'crawl-a': { src: '/pet/crawl-a.webp', height: 96 },
  'crawl-b': { src: '/pet/crawl-b.webp', height: 96 },
};

const BOX_W = 150;
const BOX_H = 140;
/** The floor she walks on: just above the bottom edge of the screen. */
const PET_FLOOR_OFFSET = BOX_H + 18;
/** Half the width of her feet; used to decide whether she is standing on the dock. */
const FEET_HALF = 30;

/** Where the dock bar is right now (it grows on hover, so measure live). */
function dockRect(): DOMRect | null {
  const el = document.querySelector('[data-dock-bar]');
  return el ? el.getBoundingClientRect() : null;
}

/** The surface under her at box position x: the dock top where the dock is, the floor elsewhere. */
function floorAt(x: number): { y: number; onDock: boolean } {
  const ground = window.innerHeight - PET_FLOOR_OFFSET;
  const r = dockRect();
  const cx = x + BOX_W / 2;
  if (r && cx + FEET_HALF > r.left && cx - FEET_HALF < r.right) {
    return { y: Math.min(ground, r.top + 4 - BOX_H), onDock: true };
  }
  return { y: ground, onDock: false };
}
const IDLE_SLEEP_MS = 30000;
const ACTIVITY_MS = 18000;
/** Side-view walk cycle (faces right): stride, passing, other stride, passing. */
const WALK_CYCLE: SpriteKey[] = ['walk-a', 'walk-pass', 'walk-b', 'walk-pass'];
const WALK_FRAME_MS = 170;
/** On top of the dock she crawls on hands and knees. */
const CRAWL_CYCLE: SpriteKey[] = ['crawl-a', 'crawl-b', 'crawl-a', 'crawl-b'];
const PRELOAD = [
  '/pet/pull.webp',
  ...['listen', 'front', 'left', 'blink', 'think', 'talk', 'talk-front', 'wake', 'hug', 'eggtart'].map((k) => `/pet/sit-${k}.webp`),
  '/pet/lie-write.webp',
  '/home/room-day.webp',
  '/home/room-night.webp',
  ...['tray', 'notebook', 'eggtarts'].map((k) => `/home/props/${k}.webp`),
];

/**
 * Split a reply into two or three breaths, the way people actually talk:
 * at sentence ends, grouped so the pieces come out roughly even.
 */
function splitReply(text: string): string[] {
  const sentences = text.match(/[^。！？!?；]+[。！？!?；]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  if (sentences.length <= 1) return [text];
  const parts = Math.min(3, sentences.length);
  const target = text.length / parts;
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && cur.length + s.length / 2 > target && out.length < parts - 1) {
      out.push(cur);
      cur = '';
    }
    cur += s;
  }
  if (cur) out.push(cur);
  return out;
}

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  if (h >= 7 && h < 9) return { scene: 'run', label: '上海的早上，Lucy 一般在晨跑' };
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
    x: 48, // she lives at the left; the walk sprites face right, into the desktop
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - PET_FLOOR_OFFSET) : 600,
  }));
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [walkFrame, setWalkFrame] = useState(0);
  /** Climbing onto or down from the dock; null while on level ground. */
  const [climb, setClimb] = useState<'up' | 'down' | null>(null);
  /** True for a moment after she is dropped, so only the fall is animated (not climbing). */
  const [falling, setFalling] = useState(false);
  const [mood, setMood] = useState<PetMood>('idle');
  const [routine, setRoutine] = useState<Routine>(() => getRoutine());
  const [microToast, setMicroToast] = useState<string | null>(null);

  const [showGreeting, setShowGreeting] = useState(false);
  const [phase, setPhase] = useState<Phase>('desk');
  const [homeMood, setHomeMood] = useState<HomeMood>('idle');
  const [homeNight, setHomeNight] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const [messages, setMessages] = useState<HomeMessage[]>([
    { id: 'welcome', role: 'bot', text: PINLU_PERSONA.greeting },
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef<HTMLCanvasElement | null>(null);
  const pullImgRef = useRef<HTMLImageElement | null>(null);
  const afterLeaveRef = useRef<(() => void) | null>(null);
  const homeMoodTimerRef = useRef<number | null>(null);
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
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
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

  // Preload every sprite and the home art so state changes never flash an empty frame.
  useEffect(() => {
    [...Object.values(SPRITES).map((s) => s.src), ...PRELOAD].forEach((src) => {
      const img = new Image();
      img.src = src;
      if (src === '/pet/pull.webp') pullImgRef.current = img;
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
      if (phaseRef.current !== 'desk') return;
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
      if (dragRef.current || phaseRef.current !== 'desk') return;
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
        const { x, y } = posRef.current;
        const speed = routineRef.current.scene === 'run' ? 2.6 : 1.1;
        const dir = Math.sign(target - x);
        const LOOK = 6;
        const ahead = floorAt(x + dir * LOOK);
        if (Math.abs(ahead.y - y) > 2) {
          // At the edge of the dock: climb up onto it, or hop down off it, before moving on.
          const up = ahead.y < y;
          setClimb(up ? 'up' : 'down');
          const dy = up ? -1.6 : 4.5;
          const ny = up ? Math.max(ahead.y, y + dy) : Math.min(ahead.y, y + dy);
          setPos((p) => ({ x: p.x + (up ? 0 : dir * 0.6), y: ny }));
        } else {
          setClimb(null);
          const diff = target - x;
          // Keep the height she is at; any change of level goes through the climb branch above.
          if (Math.abs(diff) <= speed) {
            setPos({ x: target, y });
            walkTargetRef.current = null;
            setMood('idle');
          } else {
            setPos({ x: x + dir * (ahead.onDock ? speed * 0.7 : speed), y });
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      window.clearInterval(decisionTimer);
      cancelAnimationFrame(rafId);
    };
  }, []);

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
        enterHomeRef.current();
      } else {
        // She always drops back to the floor (the container animates `top`).
        setFalling(true);
        window.setTimeout(() => setFalling(false), 520);
        setPos((p) => ({ ...p, y: floorAt(p.x).y }));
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

  useEffect(
    () => () => {
      stopActivity();
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
      if (homeMoodTimerRef.current) window.clearTimeout(homeMoodTimerRef.current);
    },
    []
  );

  const flashHomeMood = (next: HomeMood, ms: number) => {
    if (homeMoodTimerRef.current) window.clearTimeout(homeMoodTimerRef.current);
    setHomeMood(next);
    homeMoodTimerRef.current = window.setTimeout(() => setHomeMood('idle'), ms);
  };

  // ----- entering and leaving Lucia's home -----
  const enterHome = async () => {
    if (phaseRef.current !== 'desk') return;
    stopActivity();
    walkTargetRef.current = null;
    setShowGreeting(false);
    lastInteractRef.current = Date.now();

    const r = getRoutine();
    setRoutine(r);
    const night = r.scene === 'night' || r.scene === 'sleep';
    setHomeNight(night);
    if (r.scene === 'sleep') flashHomeMood('wake', 2200);
    else setHomeMood('idle');

    if (prefersReducedMotion()) {
      setPhase('home');
      return;
    }
    flashMood('happy', 600);
    const snap = await captureDesktop();
    if (!snap) {
      setPhase('home');
      return;
    }
    snapshotRef.current = snap;
    setPhase('entering');
  };
  const enterHomeRef = useRef(enterHome);
  enterHomeRef.current = enterHome;

  const leaveHome = (after?: () => void) => {
    if (phaseRef.current !== 'home') return;
    replyRunRef.current += 1;
    answeringRef.current = false;
    setIsThinking(false);
    setHomeMood('idle');
    afterLeaveRef.current = after ?? null;
    lastInteractRef.current = Date.now();
    if (prefersReducedMotion() || !snapshotRef.current) {
      setPhase('desk');
      afterLeaveRef.current?.();
      afterLeaveRef.current = null;
      return;
    }
    setPhase('leaving');
  };

  // Drive the transition whenever we are between the two worlds. Layout effect, so the
  // cloth is on screen before the room underneath is ever painted.
  useLayoutEffect(() => {
    if (phase !== 'entering' && phase !== 'leaving' && phase !== 'tearing') return;
    const canvas = canvasRef.current;
    const snapshot = snapshotRef.current;
    if (!canvas || !snapshot) {
      setPhase(phase === 'leaving' ? 'desk' : 'home');
      return;
    }
    const onDone = () => {
      if (luciaPullRef.current) luciaPullRef.current.style.opacity = '0';
      if (phase === 'leaving') {
        setPhase('desk');
        flashMood('happy', 1200);
        const after = afterLeaveRef.current;
        afterLeaveRef.current = null;
        if (after) window.setTimeout(after, 120);
      } else {
        setPhase('home');
      }
    };

    if (!clothSupported()) {
      if (phase === 'tearing') {
        setPhase('home');
        return;
      }
      return runCurtain({
        canvas,
        snapshot,
        pullSprite: pullImgRef.current,
        mode: phase === 'entering' ? 'open' : 'close',
        onDone,
      });
    }

    const handle = runCloth({
      canvas,
      snapshot,
      mode: phase === 'entering' ? 'lucia' : phase === 'tearing' ? 'manual' : 'close',
      grab: tearGrabRef.current ?? undefined,
      onGrip: (p) => {
        const el = luciaPullRef.current;
        if (!el) return;
        if (!p) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.transform = `translate(${p.x - el.offsetWidth / 2}px, ${p.y - el.offsetHeight * 0.035}px)`;
      },
      onDone,
      onAbort: () => setPhase('desk'),
    });
    return handle.cancel;
  }, [phase]);

  // The visitor can also tear the desktop open themselves: drag on an empty patch of wallpaper.
  const tearGrabRef = useRef<{ x: number; y: number } | null>(null);
  const luciaPullRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let down: { x: number; y: number } | null = null;
    let last = { x: 0, y: 0 };
    let capturing = false;
    const onDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'desk') return;
      const t = e.target as HTMLElement | null;
      if (!t || !t.classList.contains('macos-wallpaper')) return;
      down = { x: e.clientX, y: e.clientY };
      last = { ...down };
    };
    const onMove = async (e: PointerEvent) => {
      if (!down) return;
      last = { x: e.clientX, y: e.clientY };
      if (capturing || Math.hypot(last.x - down.x, last.y - down.y) < 16) return;
      capturing = true;
      stopActivity();
      setShowGreeting(false);
      const snap = await captureDesktop();
      capturing = false;
      if (!snap || !down || phaseRef.current !== 'desk') {
        down = null;
        return;
      }
      snapshotRef.current = snap;
      tearGrabRef.current = { ...last };
      down = null;
      const r = getRoutine();
      setRoutine(r);
      setHomeNight(r.scene === 'night' || r.scene === 'sleep');
      setHomeMood(r.scene === 'sleep' ? 'wake' : 'idle');
      setPhase('tearing');
    };
    const onUp = () => {
      if (!capturing) down = null;
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Bumped whenever a reply should stop (she was asked again, or the visitor left).
  const replyRunRef = useRef(0);
  const answeringRef = useRef(false);

  const askQuestion = async (text: string) => {
    const clean = text.trim();
    if (!clean || answeringRef.current) return;
    answeringRef.current = true;
    const run = ++replyRunRef.current;
    const alive = () => replyRunRef.current === run;
    lastInteractRef.current = Date.now();
    stopActivity();
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    if (homeMoodTimerRef.current) window.clearTimeout(homeMoodTimerRef.current);

    // She thinks first...
    setIsThinking(true);
    setHomeMood('think');
    const reply = generatePersonaReply(clean);
    const parts = splitReply(reply.text);
    await sleep(900 + Math.min(700, clean.length * 12));

    // ...then says it in a few breaths, sometimes turning to look at you.
    for (let i = 0; i < parts.length && alive(); i++) {
      const last = i === parts.length - 1;
      setIsThinking(false);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}-${i}`, role: 'bot', text: parts[i], action: last ? reply.action : undefined },
      ]);
      setHomeMood(i % 2 === 0 ? 'talk' : 'talk-front');
      await sleep(Math.max(900, Math.min(2400, parts[i].length * 45)));
      if (!last && alive()) {
        setIsThinking(true);
        await sleep(420);
      }
    }
    if (alive()) {
      setIsThinking(false);
      flashHomeMood('talk-front', 1200);
    }
    answeringRef.current = false;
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
        triggerToast('蹭蹭，点我聊聊 Lucy 吧');
      }
    }
    lastStrokeXRef.current = e.clientX;
  };

  // Step through the walk cycle while she walks.
  useEffect(() => {
    if (mood !== 'walk' || routine.scene === 'run') return;
    const t = window.setInterval(() => setWalkFrame((f) => (f + 1) % WALK_CYCLE.length), WALK_FRAME_MS);
    return () => window.clearInterval(t);
  }, [mood, routine.scene]);

  // ----- derived view state -----
  const sprite: SpriteKey = (() => {
    switch (mood) {
      case 'drag':
        return 'drag';
      case 'sleep':
        return 'sleep';
      case 'activity':
        return routine.scene === 'night' ? 'night' : 'desk';
      case 'walk':
        if (climb === 'up') return 'climb';
        if (climb === 'down') return 'walk-pass';
        if (routine.scene === 'run') return 'run';
        return (pos.y < window.innerHeight - PET_FLOOR_OFFSET - 4 ? CRAWL_CYCLE : WALK_CYCLE)[walkFrame];
      default:
        return 'idle';
    }
  })();

  // Side-view sprites (run and walk) face right natively; mirror them to walk left.
  const flip = (sprite === 'run' || sprite.startsWith('walk') || sprite.startsWith('crawl')) && facing === 'left';

  const animClass =
    mood === 'drag'
      ? 'animate-pet-dangle'
      : mood === 'walk'
        ? sprite === 'run'
          ? 'animate-pet-run'
          : sprite === 'climb'
            ? 'animate-pet-climb'
            : 'animate-pet-step'
        : mood === 'happy'
          ? 'animate-pet-jump'
          : mood === 'sleep'
            ? 'animate-pet-breathe-slow'
            : 'animate-pet-sway';

  const openLeft = pos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 600);
  const statusLabel =
    mood === 'activity' ? routine.label : mood === 'sleep' ? '睡着了，摸摸她就会醒' : '拎起我，或者点我去她家聊天';

  if (phase !== 'desk') {
    return (
      <>
        <LuciaHome
          night={homeNight}
          mood={homeMood}
          messages={messages}
          isThinking={isThinking}
          quickPrompts={PINLU_PERSONA.quickPrompts}
          onAsk={askQuestion}
          onAction={(appId) => leaveHome(() => onOpenApp(appId))}
          onLeave={() => leaveHome()}
          settled={phase === 'home'}
          arriving={phase === 'entering'}
        />
        {(phase === 'entering' || phase === 'leaving' || phase === 'tearing') && (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={`fixed inset-0 z-[90] ${phase === 'tearing' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-auto'}`}
          />
        )}
        {phase === 'entering' && (
          <img
            ref={luciaPullRef}
            src="/pet/pull.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[91] h-[210px] w-auto opacity-0 drop-shadow-[0_4px_6px_rgba(43,35,32,0.2)]"
          />
        )}
      </>
    );
  }

  return (
    <div
      data-no-snapshot=""
      style={{ left: pos.x, top: pos.y, width: BOX_W, height: BOX_H }}
      className={`pointer-events-none fixed ${falling ? 'transition-[top] duration-500 ease-[cubic-bezier(0.5,0,0.75,0)]' : ''} ${
        mood === 'drag' ? 'z-[70]' : 'z-40'
      }`}
    >
      {/* Micro status toast */}
      {microToast && !showGreeting && (
        <div
          className={`liquid-glass-pill absolute -top-8 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium text-stone-700 ${
            openLeft ? 'right-2' : 'left-2'
          }`}
        >
          {microToast}
        </div>
      )}

      {/* First-visit proactive greeting bubble */}
      {showGreeting && (
        <div
          onClick={() => enterHome()}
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
          <div className="mt-2 text-[11px] font-medium text-[#2F5DA8]">点我去我家坐坐，也可以直接把桌面撕开</div>
        </div>
      )}

      {/* Lucia */}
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
            mood === 'drag' || climb ? 'w-8 opacity-0' : mood === 'sleep' ? 'w-24 opacity-70' : 'w-16 opacity-70'
          }`}
        />

        <div
          className="relative"
          style={{ height: SPRITES[sprite].height, transform: flip ? 'scaleX(-1)' : undefined }}
        >
          <img
            key={sprite.startsWith('walk') ? 'walk' : sprite.startsWith('crawl') ? 'crawl' : sprite}
            src={SPRITES[sprite].src}
            alt={`Lucia: ${statusLabel}`}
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
            className={`pet-anim pointer-events-auto h-full w-auto select-none touch-none ${animClass}`}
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
