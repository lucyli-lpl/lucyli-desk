/**
 * Curtain transition between the desktop and Lucia's home.
 *
 * The live DOM cannot be bent, so the desktop is captured once as a bitmap
 * (see captureDesktop) and drawn onto a full-screen canvas in thin vertical
 * strips. Shifting each strip by a bell-shaped offset makes the desktop sag
 * where Lucia grips it, and a few tapered folds radiating from her hands sell
 * the "fabric" read. Folds and outlines use the mascot palette (#2B2320).
 */

export type CurtainMode = 'open' | 'close';

interface RunOptions {
  canvas: HTMLCanvasElement;
  snapshot: HTMLCanvasElement;
  /** Back-view pull sprite; only used when opening. */
  pullSprite?: HTMLImageElement | null;
  mode: CurtainMode;
  onDone: () => void;
}

const INK = '43, 35, 32';
const GRAB_MS = 360;
const SLIDE_MS = 900;
const CLOSE_MS = 760;
const PULL_HEIGHT = 210;
/** Where her knuckles sit, as a fraction of the sprite height from the top. */
const GRIP_FRACTION = 0.035;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t: number) => t * t * t;
const easeOutBack = (t: number) => {
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Fold rays: angle (deg from straight down), length (px), max half-width, bend. */
const FOLDS: Array<[number, number, number, number]> = [
  [-55, 200, 8, -0.25],
  [-30, 290, 11, -0.15],
  [-10, 160, 6, 0.1],
  [15, 250, 10, 0.18],
  [40, 230, 9, 0.22],
  [62, 140, 6, 0.3],
];

export function runCurtain({ canvas, snapshot, pullSprite, mode, onDone }: RunOptions): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onDone();
    return () => {};
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sx = snapshot.width / W;
  const sy = snapshot.height / H;
  const cx = W / 2;
  const spread = Math.max(140, Math.min(240, W * 0.17));
  const STEP = 3;

  const bell = (x: number) => Math.exp(-((x - cx) ** 2) / (2 * spread * spread));

  const draw = (off: number, dip: number, foldAlpha: number, lucia: { y: number; alpha: number } | null) => {
    ctx.clearRect(0, 0, W, H);
    const top = (x: number) => off + dip * bell(x);

    // Soft shadow cast above the cloth edge onto the room behind.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, H + 40);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, top(x));
    ctx.lineTo(W, H + 40);
    ctx.closePath();
    ctx.shadowColor = `rgba(${INK}, 0.32)`;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = -4;
    ctx.fillStyle = '#f4ede2';
    ctx.fill();
    ctx.restore();

    // The desktop itself, strip by strip.
    for (let x = 0; x < W; x += STEP) {
      const t = top(x + STEP / 2);
      if (t >= H) continue;
      ctx.drawImage(snapshot, x * sx, 0, STEP * sx, snapshot.height, x, t, STEP + 0.6, H);
    }

    // Folds radiating from the grip point.
    if (foldAlpha > 0.01) {
      const gx = cx;
      const gy = off + dip + 6;
      for (const [ang, len, half, bend] of FOLDS) {
        const a = (ang * Math.PI) / 180;
        const nx = Math.cos(a);
        const ny = -Math.sin(a);
        const pts: Array<[number, number]> = [];
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          const b = ((ang + bend * 40 * t) * Math.PI) / 180;
          pts.push([gx + Math.sin(b) * len * t, gy + Math.cos(b) * len * t]);
        }
        ctx.beginPath();
        pts.forEach(([px, py], i) => {
          const w = half * Math.sin(Math.PI * (i / 20));
          if (i === 0) ctx.moveTo(px + nx * w, py + ny * w);
          else ctx.lineTo(px + nx * w, py + ny * w);
        });
        for (let i = pts.length - 1; i >= 0; i--) {
          const [px, py] = pts[i];
          const w = half * Math.sin(Math.PI * (i / 20)) * 0.3;
          ctx.lineTo(px - nx * w, py - ny * w);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${INK}, ${0.11 * foldAlpha})`;
        ctx.fill();

        ctx.beginPath();
        pts.slice(2, 17).forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle = `rgba(${INK}, ${0.3 * foldAlpha})`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Illustrated outline along the cloth edge.
    ctx.beginPath();
    for (let x = 0; x <= W; x += 6) {
      if (x === 0) ctx.moveTo(x, top(x));
      else ctx.lineTo(x, top(x));
    }
    ctx.strokeStyle = `rgb(${INK})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Lucia hanging from the edge (back view).
    if (lucia && pullSprite && pullSprite.complete && pullSprite.naturalWidth) {
      const h = PULL_HEIGHT;
      const w = (pullSprite.naturalWidth / pullSprite.naturalHeight) * h;
      ctx.save();
      ctx.globalAlpha = lucia.alpha;
      ctx.drawImage(pullSprite, cx - w / 2, lucia.y - h * GRIP_FRACTION, w, h);
      ctx.restore();
    }
  };

  let raf = 0;
  let cancelled = false;
  const start = performance.now();
  const MAX_DIP = Math.min(76, H * 0.1);

  const frame = (now: number) => {
    if (cancelled) return;
    const t = now - start;

    if (mode === 'open') {
      if (t < GRAB_MS) {
        // She grabs the top edge and her weight makes it sag.
        const p = easeOutCubic(t / GRAB_MS);
        const dip = MAX_DIP * p;
        draw(0, dip, p, { y: dip, alpha: Math.min(1, t / 140) });
      } else if (t < GRAB_MS + SLIDE_MS) {
        // The whole desktop slides down with her, accelerating like a falling cloth.
        const p = (t - GRAB_MS) / SLIDE_MS;
        const off = easeInCubic(p) * (H + 80);
        const dip = MAX_DIP * (1 + 0.06 * Math.sin(p * Math.PI * 3));
        draw(off, dip, 1 - p * 0.3, { y: off + dip, alpha: 1 });
      } else {
        ctx.clearRect(0, 0, W, H);
        onDone();
        return;
      }
    } else {
      if (t < CLOSE_MS) {
        // The desktop drops back from the top, overshoots a little and settles.
        const p = t / CLOSE_MS;
        const off = (easeOutBack(p) - 1) * (H + 60);
        const ripple = MAX_DIP * 0.55 * Math.sin(p * Math.PI * 2.4) * (1 - p);
        draw(off, ripple, Math.max(0, 0.6 - p), null);
      } else {
        draw(0, 0, 0, null);
        onDone();
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
  };
}

/** Capture the desktop (everything under #root except nodes marked data-no-snapshot). */
export async function captureDesktop(): Promise<HTMLCanvasElement | null> {
  const root = document.getElementById('root');
  if (!root) return null;
  try {
    const [{ toCanvas }, { fontEmbedCSS }] = await Promise.all([import('html-to-image'), import('./fonts')]);
    const fonts = await fontEmbedCSS();
    return await toCanvas(root, {
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#f7f2e9',
      // embed our own fonts (so text keeps its width); never crawl stylesheets for others
      ...(fonts ? { fontEmbedCSS: fonts } : { skipFonts: true }),
      filter: (node) => !(node instanceof HTMLElement && node.dataset.noSnapshot !== undefined),
    });
  } catch {
    return null;
  }
}
