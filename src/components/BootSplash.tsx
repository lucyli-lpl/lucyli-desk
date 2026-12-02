import { useEffect, useRef, useState } from 'react';

interface BootSplashProps {
  onComplete: () => void;
}

interface Particle {
  sx: number;
  sy: number;
  mx: number; // mid scatter point
  my: number;
  tx: number;
  ty: number;
  size: number;
  delay: number;
  hue: string;
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function sampleTextPoints(
  text: string,
  font: string,
  width: number,
  height: number,
  step: number
): Array<{ x: number; y: number }> {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);

  const img = ctx.getImageData(0, 0, width, height).data;
  const pts: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = img[(y * width + x) * 4 + 3];
      if (alpha > 110) {
        pts.push({ x, y });
      }
    }
  }
  return pts;
}

export function BootSplash({ onComplete }: BootSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'canvas' | 'fly' | 'done'>('canvas');
  const [fadingBg, setFadingBg] = useState(false);
  const finishedRef = useRef(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('done');
    onComplete();
  };

  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const run = async () => {
      // Wait briefly for Sacramento & Inter fonts so handwriting looks crisp
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 700)),
        ]);
      } catch {
        // proceed with fallback font
      }
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = window.innerWidth;
      const H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.scale(dpr, dpr);

      const greeting = "Welcome to Pinlu's Desk";
      const scriptSize = Math.max(44, Math.min(86, Math.floor(W / 14)));
      const scriptFont = `400 ${scriptSize}px "Sacramento", "Snell Roundhand", "Brush Script MT", cursive`;
      const lplFont = `700 68px "Inter", -apple-system, sans-serif`;

      // Measure greeting bounds for smooth left-to-right writing clip
      ctx.font = scriptFont;
      const textWidth = ctx.measureText(greeting).width;
      const leftEdge = W / 2 - textWidth / 2 - 24;
      const totalSpan = textWidth + 48;

      // Sample source (greeting) and target (LPL) points for particle morph
      const step = W < 640 ? 4 : 3;
      const srcPts = sampleTextPoints(greeting, scriptFont, W, H, step);
      const dstPts = sampleTextPoints('LPL', lplFont, W, H, 3);

      const count = Math.min(900, Math.max(srcPts.length, dstPts.length, 320));
      const palette = ['#ffffff', '#f8fafc', '#e0f2fe', '#fef3c7', '#e2e8f0'];
      const particles: Particle[] = [];

      for (let i = 0; i < count; i++) {
        const s = srcPts.length > 0 ? srcPts[i % srcPts.length] : { x: W / 2, y: H / 2 };
        const d = dstPts.length > 0 ? dstPts[i % dstPts.length] : { x: W / 2, y: H / 2 };
        const angle = Math.random() * Math.PI * 2;
        const radius = 26 + Math.random() * 90;
        particles.push({
          sx: s.x,
          sy: s.y,
          mx: s.x + Math.cos(angle) * radius,
          my: s.y + Math.sin(angle) * radius,
          tx: d.x,
          ty: d.y,
          size: 1.3 + Math.random() * 1.4,
          delay: Math.random() * 0.16,
          hue: palette[i % palette.length],
        });
      }

      // Timeline (ms)
      const T_WRITE = 1650; // Apple Hello handwriting reveal
      const T_HOLD = 250; // brief pause to appreciate
      const T_MORPH = 1150; // shatter into stardust & reform as LPL
      const T_TOTAL_CANVAS = T_WRITE + T_HOLD + T_MORPH;

      const startTime = performance.now();

      const draw = (now: number) => {
        if (cancelled || finishedRef.current) return;
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, W, H);

        if (elapsed <= T_WRITE + T_HOLD) {
          // Phase 1: Smooth Apple Hello cursive reveal with soft glowing pen tip
          const p = Math.min(1, elapsed / T_WRITE);
          const eased = easeInOutCubic(p);
          const revealX = leftEdge + totalSpan * eased;

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, revealX, H);
          ctx.clip();

          // Subtle luminous stroke glow
          ctx.font = scriptFont;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#ffffff';
          ctx.fillText(greeting, W / 2, H / 2);
          ctx.restore();

          // Soft glowing pen-tip spark while actively writing
          if (p < 0.99) {
            const grad = ctx.createRadialGradient(revealX, H / 2, 0, revealX, H / 2, 22);
            grad.addColorStop(0, 'rgba(255,255,255,0.85)');
            grad.addColorStop(0.4, 'rgba(186,230,253,0.35)');
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(revealX, H / 2, 22, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (elapsed <= T_TOTAL_CANVAS) {
          // Phase 2: Shatter into luminous particles -> coalesce into LPL
          const raw = (elapsed - T_WRITE - T_HOLD) / T_MORPH;

          for (let i = 0; i < particles.length; i++) {
            const pt = particles[i];
            const localT = Math.max(0, Math.min(1, (raw - pt.delay) / (1 - pt.delay)));

            let x: number;
            let y: number;
            let alpha = 1;

            if (localT < 0.38) {
              // Shatter outward
              const k = easeOutCubic(localT / 0.38);
              x = pt.sx + (pt.mx - pt.sx) * k;
              y = pt.sy + (pt.my - pt.sy) * k;
              alpha = 0.85 + 0.15 * Math.sin(k * Math.PI);
            } else {
              // Converge into LPL
              const k = easeInOutCubic((localT - 0.38) / 0.62);
              x = pt.mx + (pt.tx - pt.mx) * k;
              y = pt.my + (pt.ty - pt.my) * k;
              alpha = 0.92;
            }

            ctx.globalAlpha = alpha;
            ctx.fillStyle = pt.hue;
            ctx.beginPath();
            ctx.arc(x, y, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Cross-fade crisp LPL text in the final 20% of morph
          if (raw > 0.78) {
            const fadeIn = (raw - 0.78) / 0.22;
            ctx.globalAlpha = easeInOutCubic(fadeIn);
            ctx.font = lplFont;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('LPL', W / 2, H / 2);
            ctx.globalAlpha = 1;
          }
        } else {
          // Phase 3: Hand off LPL badge to smooth CSS flight into top-left MenuBar
          setPhase('fly');
          requestAnimationFrame(() => {
            requestAnimationFrame(() => setFadingBg(true));
          });
          setTimeout(finish, 820);
          return;
        }

        rafId = requestAnimationFrame(draw);
      };

      rafId = requestAnimationFrame(draw);
    };

    run();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      onClick={finish}
      className={`fixed inset-0 z-[100] cursor-pointer overflow-hidden transition-colors duration-700 ${
        fadingBg ? 'pointer-events-none bg-transparent' : 'bg-[#09090b]'
      }`}
    >
      {/* Subtle dark ambient aura during boot */}
      <div
        className={`pointer-events-none fixed inset-0 transition-opacity duration-700 ${
          fadingBg ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.09) 0%, rgba(9, 9, 11, 0) 55%)',
        }}
      />

      {/* Canvas for handwriting + particle shatter/reform */}
      <canvas
        ref={canvasRef}
        className={`fixed inset-0 transition-opacity duration-200 ${
          phase === 'fly' ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Flying LPL emblem gliding to top-left MenuBar position */}
      {phase === 'fly' && (
        <div
          className={`fixed font-bold tracking-wider transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            fadingBg
              ? 'left-4 top-[7px] translate-x-0 translate-y-0 text-[12px] text-zinc-900 opacity-100'
              : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[68px] text-white opacity-100'
          }`}
        >
          LPL
        </div>
      )}

      {/* Subtle skip hint */}
      {!fadingBg && (
        <span className="pointer-events-none fixed bottom-7 left-1/2 -translate-x-1/2 text-[11px] tracking-widest uppercase text-zinc-600">
          Click anywhere to skip
        </span>
      )}
    </div>
  );
}
