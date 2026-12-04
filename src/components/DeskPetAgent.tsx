import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { generatePersonaReply, PINLU_PERSONA } from '../data/persona';
import { tx, useLang } from '../i18n';
import type { StringKey } from '../i18n/strings';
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
type SpriteKey =
  | 'idle' | 'sleep' | 'drag' | 'desk' | 'night' | 'run'
  | 'walk-a' | 'walk-pass' | 'walk-b' | 'crawl-a' | 'crawl-b'
  | 'climb-reach' | 'climb-knee' | 'sit-edge' | 'hop' | 'land';
type RoutineScene = 'run' | 'desk' | 'night' | 'sleep';

interface DeskPetAgentProps {
  bootFinished: boolean;
  onOpenApp: (id: string) => void;
  /** Step out of sight (phones, while a full-screen window is open). */
  tucked?: boolean;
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
  // Getting onto and off the dock (side view, facing right).
  'climb-reach': { src: '/pet/climb-reach.webp', height: 119 },
  'climb-knee': { src: '/pet/climb-knee.webp', height: 121 },
  'sit-edge': { src: '/pet/sit-edge.webp', height: 105 },
  hop: { src: '/pet/hop.webp', height: 107 },
  land: { src: '/pet/land.webp', height: 83 },
  'crawl-a': { src: '/pet/crawl-a.webp', height: 96 },
  'crawl-b': { src: '/pet/crawl-b.webp', height: 96 },
};

const BOX_W = 150;
const BOX_H = 140;
/** The floor she walks on: just above the bottom edge of the screen. */
const PET_FLOOR_OFFSET = BOX_H + 18;
/** Half the width of her feet; used to decide whether she is standing on the dock. */
const FEET_HALF = 30;

/**
 * Where the dock bar is. Measured at most every 250ms: reading layout every
 * animation frame forces the browser to re-layout and makes her stutter.
 */
let dockCache: { r: DOMRect | null; at: number } = { r: null, at: -1e9 };
function dockRect(): DOMRect | null {
  const now = performance.now();
  if (now - dockCache.at > 250) {
    const el = document.querySelector('[data-dock-bar]');
    dockCache = { r: el ? el.getBoundingClientRect() : null, at: now };
  }
  return dockCache.r;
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
/**
 * For poses that hold on to the dock edge: how far down the drawing the edge sits
 * (0 = top of the drawing, 1 = bottom). Used to line her forearms, hands or seat up with the dock top.
 */
const LEDGE_AT: Partial<Record<SpriteKey, number>> = { 'climb-reach': 0.47, 'climb-knee': 0.68, 'sit-edge': 0.75 };
/** Box y that puts a ledge pose's edge line exactly on the dock top. */
function ledgeY(key: SpriteKey, dockTop: number): number {
  const h = SPRITES[key].height;
  return dockTop - BOX_H + (1 - (LEDGE_AT[key] ?? 1)) * h;
}
/**
 * Where across the drawing (facing right, 0 = left edge) the part touching the dock edge sits:
 * forearms and hands for the climb, the front of the thighs for sitting.
 */
const CONTACT_AT: Partial<Record<SpriteKey, { f: number; aspect: number; inset: number }>> = {
  'climb-reach': { f: 0.9, aspect: 207 / 298, inset: 12 },
  'climb-knee': { f: 0.78, aspect: 200 / 302, inset: 14 },
  'sit-edge': { f: 0.56, aspect: 160 / 262, inset: 2 },
};
/**
 * Box x that puts a ledge pose's contact point on the dock edge.
 * `inside` is the direction (+1 / -1) in which the dock lies from that edge; `dir` is the way she faces.
 */
function ledgeX(key: SpriteKey, edge: number, inside: number, dir: number): number {
  const c = CONTACT_AT[key]!;
  const w = SPRITES[key].height * c.aspect;
  const off = (BOX_W - w) / 2 + (dir > 0 ? c.f : 1 - c.f) * w;
  return edge + inside * c.inset - off;
}
const IDLE_SLEEP_MS = 30000;
const ACTIVITY_MS = 18000;
/** Side-view walk cycle (faces right): stride, passing, other stride, passing. */
const WALK_CYCLE: SpriteKey[] = ['walk-a', 'walk-pass', 'walk-b', 'walk-pass'];
/**
 * Walk and crawl cycles are driven by distance, not by a timer: a new frame every STEP px,
 * so her legs keep pace with the ground (no skating) and frames change on the same animation
 * frame as the movement. All frames stay mounted and are swapped by opacity, so a change never
 * waits on image decoding or a React render.
 */
const STEP_PX = { walk: 11, crawl: 9 };
/**
 * Per-frame vertical nudge in px (positive = down): lines the supporting foot up with the floor
 * (the drawings have slightly different empty space under the feet).
 */
const FRAME_NUDGE: Partial<Record<SpriteKey, number>> = {
  'walk-a': 1.2,
  'walk-pass': 2.0,
  'walk-b': 0.8,
  'crawl-a': 0.4,
  'crawl-b': 1.5,
};
/** width / height of the walk and crawl drawings (all frames of a cycle share one canvas) */
const CYCLE_ASPECT = { walk: 197 / 320, crawl: 268 / 260 };
const CYCLE_FRAMES = { walk: ['walk-a', 'walk-pass', 'walk-b'] as SpriteKey[], crawl: ['crawl-a', 'crawl-b'] as SpriteKey[] };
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
  // Chinese: split after full-width punctuation. English: after . ! ? followed by a space
  // (so "Next.js" and "99.5%" stay whole).
  const cjk = /[\u4e00-\u9fff]/.test(text);
  const sentences = (cjk
    ? text.match(/[^。！？!?；]+[。！？!?；]?/g)?.map((s) => s.trim())
    : text.split(/(?<=[.!?])\s+/).map((s) => s.trim() + ' ')
  )?.filter((s) => s.trim()) ?? [text];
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
  label: StringKey;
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
  if (h >= 7 && h < 9) return { scene: 'run', label: 'pet.routine.run' };
  if (h >= 9 && h < 19) return { scene: 'desk', label: 'pet.routine.desk' };
  if (h >= 19) return { scene: 'night', label: 'pet.routine.night' };
  return { scene: 'sleep', label: 'pet.routine.sleep' };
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

export function DeskPetAgent({ bootFinished, onOpenApp, tucked = false }: DeskPetAgentProps) {
  const [pos, setPos] = useState(() => ({
    x: 48, // she lives at the left; the walk sprites face right, into the desktop
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - PET_FLOOR_OFFSET) : 600,
  }));
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  /** The mounted cycle frames (walk or crawl); the movement loop shows one at a time. */
  const cycleRef = useRef<HTMLDivElement | null>(null);
  const strideRef = useRef(0);
  const shownFrameRef = useRef<string>('');
  /** Which part of getting on/off the dock she is in; null while on level ground. */
  const [climb, setClimb] = useState<'reach' | 'knee' | 'sit' | 'hop' | 'land' | null>(null);
  const climbRef = useRef<typeof climb>(null);
  const setClimbStage = (c: typeof climb) => {
    if (climbRef.current !== c) {
      climbRef.current = c;
      setClimb(c);
    }
  };
  /** Whether she is up on the dock; only changes when she gets on or off. */
  const [onDock, setOnDock] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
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
    // the welcome line is rendered in the current language (see homeMessages below)
    { id: 'welcome', role: 'bot', text: '' },
  ]);

  const { lang, t } = useLang();
  // timers and async replies read the language at the moment they fire
  const langRef = useRef(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;
  const homeMessages = messages.map((m) =>
    m.id === 'welcome' ? { ...m, text: tx(PINLU_PERSONA.greeting, lang) } : m
  );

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
  /** Live position. Animation frames move the DOM directly from here, without re-rendering React. */
  const posRef = useRef(pos);
  const movePet = (x: number, y: number) => {
    posRef.current = { x, y };
    if (boxRef.current) boxRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  /** Advance the walk/crawl cycle by the distance just covered and show the matching frame. */
  const showCycleFrame = (dist: number, crawling: boolean) => {
    const el = cycleRef.current;
    if (!el) return;
    const kind = crawling ? 'crawl' : 'walk';
    strideRef.current += dist;
    const cycle = crawling ? CRAWL_CYCLE : WALK_CYCLE;
    const steps = strideRef.current / STEP_PX[kind];
    const key = cycle[Math.floor(steps) % cycle.length];
    if (shownFrameRef.current !== key) {
      shownFrameRef.current = key;
      for (const img of Array.from(el.children) as HTMLElement[]) {
        img.style.opacity = img.dataset.frame === key ? '1' : '0';
      }
    }
    // Between drawings the body keeps moving every animation frame: it rises through each
    // passing frame and sways a little from side to side over a full stride. Only 3 drawings,
    // but the motion never stops, which is what reads as smooth.
    const lift = crawling ? 0.8 : 1.6;
    const bob = (lift * (1 - Math.cos(Math.PI * (steps - 0.5)))) / 2;
    const sway = (crawling ? 0.6 : 1.4) * Math.sin((Math.PI * steps) / 2);
    el.style.transform = `translateY(${(FRAME_NUDGE[key] ?? 0) - bob}px) rotate(${sway}deg)`;
  };

  /** Occasionally copy the live position into React state (for bubble placement etc). */
  const lastSyncRef = useRef(0);
  const syncPos = (force = false) => {
    const now = performance.now();
    if (force || now - lastSyncRef.current > 300) {
      lastSyncRef.current = now;
      setPos({ ...posRef.current });
    }
  };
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
        triggerToast(tRef.current(r.label), 3200);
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
    let last = performance.now();
    /** A getting-on/off-the-dock move in progress. */
    let move: null | {
      kind: 'up' | 'down';
      t0: number;
      x0: number;
      y0: number;
      y1: number;
      dir: number;
      /** x of the dock edge she is climbing over */
      edge: number;
    } = null;
    const REACH_MS = 520;
    const KNEE_MS = 420;
    const SIT_MS = 380;
    const HOP_MS = 360;
    const LAND_MS = 240;
    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (moodRef.current === 'walk' && walkTargetRef.current !== null && !dragRef.current) {
        const target = walkTargetRef.current;
        const { x, y } = posRef.current;
        const run = routineRef.current.scene === 'run';

        if (move) {
          const t = now - move.t0;
          const dockTop = (move.kind === 'up' ? move.y1 : move.y0) - 4 + BOX_H;
          const ground = move.kind === 'up' ? move.y0 : move.y1;
          if (move.kind === 'up') {
            // Forearms on the ledge and heave; then a knee over the top; then up and away.
            if (t < REACH_MS) {
              setClimbStage('reach');
              const yR = ledgeY('climb-reach', dockTop);
              // a little jump from the ground to grab the edge
              const p = Math.min(1, t / 160);
              const xR = ledgeX('climb-reach', move.edge, move.dir, move.dir);
              movePet(move.x0 + (xR - move.x0) * easeInOut(p), ground + (yR - ground) * easeInOut(p));
            } else if (t < REACH_MS + KNEE_MS) {
              setClimbStage('knee');
              const p = (t - REACH_MS) / KNEE_MS;
              const xK = ledgeX('climb-knee', move.edge, move.dir, move.dir);
              movePet(xK + move.dir * 6 * easeInOut(p), ledgeY('climb-knee', dockTop));
            } else {
              // stand up just inside the edge so the floor check agrees she is on the dock
              movePet(move.edge + move.dir * (FEET_HALF + 8) - BOX_W / 2, dockTop + 4 - BOX_H);
              move = null;
              setClimbStage(null);
              setOnDock(true);
              syncPos(true);
            }
          } else {
            // Sit on the edge for a beat, hop down with a little arc, land in a crouch.
            const yS = ledgeY('sit-edge', dockTop);
            const xS = ledgeX('sit-edge', move.edge, -move.dir, move.dir);
            const xL = move.edge + move.dir * (FEET_HALF + 14) - BOX_W / 2;
            if (t < SIT_MS) {
              setClimbStage('sit');
              movePet(xS, yS);
            } else if (t < SIT_MS + HOP_MS) {
              const p = (t - SIT_MS) / HOP_MS;
              setClimbStage('hop');
              const arc = -22 * Math.sin(Math.PI * p);
              movePet(xS + (xL - xS) * p, yS + (ground - yS) * p * p + arc);
            } else if (t < SIT_MS + HOP_MS + LAND_MS) {
              if (climbRef.current !== 'land') setOnDock(false);
              setClimbStage('land');
              movePet(xL, ground);
            } else {
              move = null;
              setClimbStage(null);
              syncPos(true);
            }
          }
        } else {
          const dir = Math.sign(target - x);
          const ahead = floorAt(x + dir * 6);
          if (Math.abs(ahead.y - y) > 2) {
            const kind = ahead.y < y ? 'up' : 'down';
            const r = dockRect();
            const edge = r
              ? kind === 'up'
                ? dir > 0 ? r.left : r.right
                : dir > 0 ? r.right : r.left
              : x + BOX_W / 2;
            move = { kind, t0: now, x0: x, y0: y, y1: ahead.y, dir, edge };
          } else {
            // px per second: walking, jogging, crawling on the dock
            const speed = ahead.onDock ? 46 : run ? 156 : 66;
            const diff = target - x;
            if (Math.abs(diff) <= speed * dt) {
              movePet(target, y);
              walkTargetRef.current = null;
              setMood('idle');
              syncPos(true);
            } else {
              movePet(x + dir * speed * dt, y);
              showCycleFrame(speed * dt, ahead.onDock);
              syncPos();
            }
          }
        }
      } else if (move) {
        // Interrupted (picked up, chatting): abandon the move cleanly.
        move = null;
        setClimbStage(null);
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
      movePet(
        Math.max(12, Math.min(window.innerWidth - BOX_W, dragRef.current.origX + dx)),
        Math.max(52, Math.min(window.innerHeight - PET_FLOOR_OFFSET, dragRef.current.origY + dy))
      );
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
        // She always drops back to whatever surface is under her (the container animates the fall).
        const landing = floorAt(posRef.current.x);
        setFalling(true);
        window.setTimeout(() => setFalling(false), 520);
        requestAnimationFrame(() => {
          movePet(posRef.current.x, landing.y);
          setOnDock(landing.onDock);
          syncPos(true);
        });
        flashMood('happy', 1300);
        triggerToast(tRef.current('pet.toast.dropped'));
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
    const reply = generatePersonaReply(clean, langRef.current);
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
      triggerToast(t('pet.toast.woke'));
      return;
    }
    if (lastStrokeXRef.current !== null && Math.abs(e.clientX - lastStrokeXRef.current) > 10) {
      petStrokeCountRef.current += 1;
      if (petStrokeCountRef.current >= 6) {
        petStrokeCountRef.current = 0;
        stopActivity();
        flashMood('happy', 1500);
        triggerToast(t('pet.toast.petted'));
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
      case 'activity':
        return routine.scene === 'night' ? 'night' : 'desk';
      case 'walk':
        if (climb === 'reach') return 'climb-reach';
        if (climb === 'knee') return 'climb-knee';
        if (climb === 'sit') return 'sit-edge';
        if (climb === 'hop') return 'hop';
        if (climb === 'land') return 'land';
        if (onDock) return 'crawl-a';
        if (routine.scene === 'run') return 'run';
        return 'walk-a';
      default:
        return 'idle';
    }
  })();

  // Side-view sprites (run and walk) face right natively; mirror them to walk left.
  const SIDE_VIEW: SpriteKey[] = ['run', 'walk-a', 'walk-pass', 'walk-b', 'crawl-a', 'crawl-b', 'climb-reach', 'climb-knee', 'sit-edge', 'hop', 'land'];
  const flip = SIDE_VIEW.includes(sprite) && facing === 'left';
  const cycleKind: 'walk' | 'crawl' | null =
    mood === 'walk' && !climb && sprite !== 'run' ? (onDock ? 'crawl' : 'walk') : null;
  // A new cycle starts from its first frame.
  useEffect(() => {
    shownFrameRef.current = '';
    strideRef.current = 0;
  }, [cycleKind]);

  const animClass =
    mood === 'drag'
      ? 'animate-pet-dangle'
      : mood === 'walk'
        ? sprite === 'run'
          ? 'animate-pet-run'
          : climb
            ? climb === 'reach'
              ? 'animate-pet-climb'
              : ''
            : ''
        : mood === 'happy'
          ? 'animate-pet-jump'
          : mood === 'sleep'
            ? 'animate-pet-breathe-slow'
            : 'animate-pet-sway';

  const openLeft = pos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 600);
  // The greeting opens towards the middle of the screen, but never past either edge (phones are narrow).
  const GREETING_W = 256;
  const vwNow = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const greetingLeft = Math.min(
    Math.max(openLeft ? BOX_W - GREETING_W : 0, 8 - pos.x),
    vwNow - 8 - GREETING_W - pos.x
  );
  const statusLabel =
    mood === 'activity' ? t(routine.label) : mood === 'sleep' ? t('pet.status.sleep') : t('pet.status.idle');

  if (phase !== 'desk') {
    return (
      <>
        <LuciaHome
          night={homeNight}
          mood={homeMood}
          messages={homeMessages}
          isThinking={isThinking}
          quickPrompts={PINLU_PERSONA.quickPrompts.map((q) => tx(q, lang))}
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
      ref={boxRef}
      style={{
        left: 0,
        top: 0,
        width: BOX_W,
        height: BOX_H,
        transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`,
        willChange: 'transform',
      }}
      className={`pointer-events-none fixed ${falling ? 'transition-transform duration-500 ease-[cubic-bezier(0.5,0,0.75,0)]' : ''} ${
        mood === 'drag' ? 'z-[70]' : 'z-40'
      } ${tucked ? 'invisible opacity-0' : ''}`}
    >
      {/* Micro status toast */}
      {microToast && !showGreeting && (
        <div
          className={`pet-glass-pill absolute -top-8 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium text-stone-700 ${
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
          className="pet-glass pointer-events-auto absolute w-64 rounded-2xl p-3.5 text-left transition-opacity duration-300"
          style={{ bottom: BOX_H + 6, left: greetingLeft }}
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
          <p className="text-[12px] leading-relaxed text-stone-700">{tx(PINLU_PERSONA.greeting, lang)}</p>
          <div className="mt-2 text-[11px] font-medium text-[#2F5DA8]">{t('pet.greetingCta')}</div>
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
          className={`pet-ground-shadow pointer-events-none absolute bottom-0 h-3 transition-[width,opacity] duration-300 ${
            mood === 'drag' || climb ? 'w-8 opacity-0' : mood === 'sleep' ? 'w-24 opacity-70' : 'w-16 opacity-70'
          }`}
        />

        <div
          className="pet-anim pointer-events-auto relative touch-none select-none"
          style={{ height: SPRITES[sprite].height, transform: flip ? 'scaleX(-1)' : undefined }}
          onMouseMove={handlePetting}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            lastInteractRef.current = Date.now();
            dragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origX: posRef.current.x,
              origY: posRef.current.y,
              moved: false,
            };
          }}
        >
          {cycleKind ? (
            // Walking or crawling: every frame mounted, the movement loop shows one (see showCycleFrame).
            <div ref={cycleRef} className="relative h-full origin-bottom" style={{ width: SPRITES[sprite].height * CYCLE_ASPECT[cycleKind] }}>
              {CYCLE_FRAMES[cycleKind].map((k, i) => (
                <img
                  key={k}
                  data-frame={k}
                  src={SPRITES[k].src}
                  alt={i === 0 ? `Lucia: ${statusLabel}` : ''}
                  title={statusLabel}
                  draggable={false}
                  className="absolute inset-0 h-full w-full select-none"
                  style={{ opacity: i === 0 ? 1 : 0 }}
                />
              ))}
            </div>
          ) : (
            <img
              key={sprite}
              src={SPRITES[sprite].src}
              alt={`Lucia: ${statusLabel}`}
              title={statusLabel}
              draggable={false}
              className={`pet-anim h-full w-auto select-none ${animClass}`}
            />
          )}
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
