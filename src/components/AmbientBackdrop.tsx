import { useEffect, useRef } from 'react';
import type { BackdropStyle } from '../types/playlist';

interface AmbientBackdropProps {
  accent: string;
  secondary: string;
  isDark: boolean;
  styleMode: BackdropStyle;
}

const DARK_WALLPAPER = '/src/assets/images/wallpaper_liquid_dark_1797706379465.jpg';
const LIGHT_WALLPAPER = '/src/assets/images/wallpaper_liquid_light_1797706379781.jpg';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Ripple {
  x: number;
  y: number;
  bornAt: number;
}

function parseHex(hex: string, fallback: RGB): RGB {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(from: RGB, to: RGB, t: number): RGB {
  return {
    r: lerp(from.r, to.r, t),
    g: lerp(from.g, to.g, t),
    b: lerp(from.b, to.b, t),
  };
}

function rgba(c: RGB, alpha: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
}

export function AmbientBackdrop({
  accent,
  secondary,
  isDark,
  styleMode,
}: AmbientBackdropProps) {
  if (styleMode === 'spotlight') {
    return <SpotlightGridCanvas accent={accent} secondary={secondary} isDark={isDark} />;
  }

  if (styleMode === 'silk') {
    return <FluidMeshCanvas accent={accent} secondary={secondary} isDark={isDark} />;
  }

  if (styleMode === 'pure') {
    return (
      <div
        className="ambient-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
        aria-hidden="true"
        style={{
          background: isDark
            ? `radial-gradient(ellipse 80% 60% at 50% 0%, ${accent}22 0%, transparent 65%), linear-gradient(180deg, #090d16 0%, #05080f 100%)`
            : `radial-gradient(ellipse 80% 60% at 50% 0%, ${accent}1a 0%, transparent 65%), linear-gradient(180deg, #f4f7fb 0%, #e7edf6 100%)`,
        }}
      />
    );
  }

  return <SculptedGlassLayer accent={accent} secondary={secondary} isDark={isDark} />;
}

// 1. Sculpted dark & light glass wallpaper with gentle breathing drift & pointer parallax
function SculptedGlassLayer({
  accent,
  secondary,
  isDark,
}: {
  accent: string;
  secondary: string;
  isDark: boolean;
}) {
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let running = !document.hidden;

    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -20;
      ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -15;
    };

    const tick = (now: number) => {
      if (!running) {
        rafId = 0;
        return;
      }
      const t = now * 0.00018;
      const driftX = Math.sin(t) * 8;
      const driftY = Math.cos(t * 0.78) * 6;
      const breath = 1.07 + Math.sin(t * 0.52) * 0.014;
      cx = lerp(cx, tx, 0.05);
      cy = lerp(cy, ty, 0.05);
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `translate3d(${(cx + driftX).toFixed(2)}px, ${(cy + driftY).toFixed(2)}px, 0) scale(${breath.toFixed(4)})`;
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running && !rafId) {
        rafId = requestAnimationFrame(tick);
      } else if (!running && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (running) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div
      className="ambient-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#e7edf6] dark:bg-[#050810]"
      aria-hidden="true"
    >
      <div
        ref={parallaxRef}
        className="absolute inset-0 will-change-transform"
        style={{ transform: 'translate3d(0, 0, 0) scale(1.07)' }}
      >
        <img
          src={LIGHT_WALLPAPER}
          alt=""
          decoding="async"
          fetchPriority={isDark ? 'low' : 'high'}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
            isDark ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <img
          src={DARK_WALLPAPER}
          alt=""
          decoding="async"
          fetchPriority={isDark ? 'high' : 'low'}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
            isDark ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      <div
        className="absolute inset-0 transition-all duration-500"
        style={{
          background: `radial-gradient(circle at 22% 18%, ${accent}${isDark ? '34' : '1f'} 0%, transparent 56%), radial-gradient(circle at 82% 76%, ${secondary}${isDark ? '2e' : '1c'} 0%, transparent 58%)`,
          mixBlendMode: isDark ? 'screen' : 'multiply',
        }}
      />

      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          isDark
            ? 'bg-gradient-to-b from-[#060912]/38 via-[#060912]/22 to-[#060912]/48'
            : 'bg-gradient-to-b from-white/24 via-white/10 to-white/28'
        }`}
      />
    </div>
  );
}

// 2. Signature Interactive Spotlight Dot-Grid (Linear / Raycast / Vercel inspired)
// Smooth magnetic dot displacement, theme-tinted cursor spotlight, and click wave ripples.
function SpotlightGridCanvas({
  accent,
  secondary,
  isDark,
}: {
  accent: string;
  secondary: string;
  isDark: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef({
    accent: parseHex(accent, { r: 10, g: 132, b: 255 }),
    secondary: parseHex(secondary, { r: 90, g: 200, b: 250 }),
    dark: isDark ? 1 : 0,
  });

  useEffect(() => {
    targetRef.current.accent = parseHex(accent, { r: 10, g: 132, b: 255 });
    targetRef.current.secondary = parseHex(secondary, { r: 90, g: 200, b: 250 });
    targetRef.current.dark = isDark ? 1 : 0;
  }, [accent, secondary, isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let running = !document.hidden;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(1.5, window.devicePixelRatio || 1);

    let curAccent: RGB = { ...targetRef.current.accent };
    let curSecondary: RGB = { ...targetRef.current.secondary };
    let curDark = targetRef.current.dark;

    let ptrX = width * 0.5;
    let ptrY = height * 0.36;
    let smoothX = ptrX;
    let smoothY = ptrY;
    let lastMoveAt = performance.now() - 4000;
    const ripples: Ripple[] = [];

    const resize = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
      lastMoveAt = performance.now();
    };

    const onPointerDown = (e: PointerEvent) => {
      // Launch a subtle expanding wave ripple across the dot matrix
      ripples.push({ x: e.clientX, y: e.clientY, bornAt: performance.now() });
      if (ripples.length > 4) ripples.shift();
      ptrX = e.clientX;
      ptrY = e.clientY;
      lastMoveAt = performance.now();
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const draw = (now: number) => {
      curAccent = lerpRgb(curAccent, targetRef.current.accent, 0.06);
      curSecondary = lerpRgb(curSecondary, targetRef.current.secondary, 0.06);
      curDark = lerp(curDark, targetRef.current.dark, 0.08);

      // Gently wander the light when idle so touchscreens & resting pages still feel alive
      const idleSec = (now - lastMoveAt) / 1000;
      const idleBlend = Math.max(0, Math.min(1, (idleSec - 2.6) / 2.2));
      const wanderX = width * (0.5 + 0.24 * Math.sin(now * 0.00034));
      const wanderY = height * (0.38 + 0.16 * Math.cos(now * 0.00027));

      const aimX = lerp(ptrX, wanderX, idleBlend * 0.85);
      const aimY = lerp(ptrY, wanderY, idleBlend * 0.85);
      smoothX = lerp(smoothX, aimX, 0.09);
      smoothY = lerp(smoothY, aimY, 0.09);

      // Prune completed ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].bornAt > 1650) {
          ripples.splice(i, 1);
        }
      }

      // 1. Clean architectural base gradient
      const bg = ctx.createLinearGradient(0, 0, width, height);
      const topCol = lerpRgb({ r: 244, g: 247, b: 252 }, { r: 8, g: 12, b: 22 }, curDark);
      const botCol = lerpRgb({ r: 230, g: 237, b: 248 }, { r: 4, g: 7, b: 14 }, curDark);
      bg.addColorStop(0, rgba(topCol, 1));
      bg.addColorStop(1, rgba(botCol, 1));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft top ambient horizon wash
      const topWash = ctx.createRadialGradient(
        width * 0.5,
        -height * 0.12,
        0,
        width * 0.5,
        height * 0.08,
        Math.max(width, height) * 0.72
      );
      topWash.addColorStop(0, rgba(curAccent, lerp(0.14, 0.2, curDark)));
      topWash.addColorStop(0.5, rgba(curSecondary, lerp(0.06, 0.08, curDark)));
      topWash.addColorStop(1, rgba(curAccent, 0));
      ctx.fillStyle = topWash;
      ctx.fillRect(0, 0, width, height);

      // 3. Soft cursor spotlight glow underneath the dots
      const spotRadius = Math.max(260, Math.min(460, width * 0.34));
      const spot = ctx.createRadialGradient(smoothX, smoothY, 0, smoothX, smoothY, spotRadius);
      spot.addColorStop(0, rgba(curAccent, lerp(0.16, 0.24, curDark)));
      spot.addColorStop(0.45, rgba(curSecondary, lerp(0.08, 0.11, curDark)));
      spot.addColorStop(1, rgba(curAccent, 0));
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);

      // 4. Interactive magnetic dot matrix with wave ripples
      const spacing = width < 640 ? 32 : 38;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;

      const neutralDot: RGB = lerpRgb(
        { r: 100, g: 116, b: 139 },
        { r: 148, g: 163, b: 184 },
        curDark
      );
      const baseAlpha = lerp(0.18, 0.2, curDark);
      const influenceRadius = 240;
      const influenceRadiusSq = influenceRadius * influenceRadius;
      const activeRipples = ripples.map((rip) => {
        const age = (now - rip.bornAt) / 1000;
        const ripRadius = age * 460;
        return {
          x: rip.x,
          y: rip.y,
          ripRadius,
          minSq: Math.max(0, ripRadius - 68) ** 2,
          maxSq: (ripRadius + 68) ** 2,
          fade: Math.max(0, 1 - age / 1.65),
        };
      });

      // Batch all calm resting dots into a single draw call for locked 60fps
      ctx.fillStyle = rgba(neutralDot, baseAlpha);
      ctx.beginPath();
      const litDots: Array<{ x: number; y: number; r: number; e: number; wb: number; p: number }> = [];

      for (let r = 0; r < rows; r++) {
        const by = offsetY + r * spacing;
        const dy = by - smoothY;
        const dySq = dy * dy;
        for (let c = 0; c < cols; c++) {
          const bx = offsetX + c * spacing;
          const dx = bx - smoothX;
          const distSq = dx * dx + dySq;

          let proximity = 0;
          let dispX = 0;
          let dispY = 0;
          let waveBoost = 0;

          if (distSq < influenceRadiusSq && distSq > 0.000001) {
            const dist = Math.sqrt(distSq);
            const norm = 1 - dist / influenceRadius;
            proximity = norm * norm;
            const push = Math.sin(norm * Math.PI) * 5.2;
            dispX = (dx / dist) * push;
            dispY = (dy / dist) * push;
          }

          for (let i = 0; i < activeRipples.length; i++) {
            const rip = activeRipples[i];
            const rdx = bx - rip.x;
            const rdy = by - rip.y;
            const rdistSq = rdx * rdx + rdy * rdy;
            if (rdistSq < rip.minSq || rdistSq > rip.maxSq || rdistSq <= 0.000001) continue;
            const rdist = Math.sqrt(rdistSq);
            const band = Math.abs(rdist - rip.ripRadius);
            if (band < 68) {
              const strength = (1 - band / 68) * rip.fade;
              waveBoost = Math.max(waveBoost, strength);
              dispX += (rdx / rdist) * strength * 4.5;
              dispY += (rdy / rdist) * strength * 4.5;
            }
          }

          const energy = Math.min(1, proximity + waveBoost * 0.9);
          if (energy <= 0.025) {
            ctx.moveTo(bx + 1.2, by);
            ctx.arc(bx, by, 1.2, 0, Math.PI * 2);
          } else {
            litDots.push({
              x: bx + dispX,
              y: by + dispY,
              r: 1.2 + energy * 1.95,
              e: energy,
              wb: waveBoost,
              p: proximity,
            });
          }
        }
      }
      ctx.fill();

      // Draw only the active spotlight / ripple dots individually
      for (let i = 0; i < litDots.length; i++) {
        const d = litDots[i];
        const color = lerpRgb(
          neutralDot,
          lerpRgb(curAccent, curSecondary, Math.min(1, d.wb + d.p * 0.4)),
          Math.min(1, d.e * 1.15)
        );
        ctx.fillStyle = rgba(color, baseAlpha + d.e * lerp(0.62, 0.72, curDark));
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced && running) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running && !prefersReduced && !rafId) {
        rafId = requestAnimationFrame(draw);
      } else if (!running && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    draw(performance.now());
    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <div
      className="ambient-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="liquid-grain absolute inset-0 opacity-[0.025] dark:opacity-[0.04]" />
    </div>
  );
}

// 3. Soft interactive gradient mesh (Stripe / macOS inspired)
function FluidMeshCanvas({
  accent,
  secondary,
  isDark,
}: {
  accent: string;
  secondary: string;
  isDark: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef({
    accent: parseHex(accent, { r: 10, g: 132, b: 255 }),
    secondary: parseHex(secondary, { r: 90, g: 200, b: 250 }),
    dark: isDark ? 1 : 0,
  });

  useEffect(() => {
    targetRef.current.accent = parseHex(accent, { r: 10, g: 132, b: 255 });
    targetRef.current.secondary = parseHex(secondary, { r: 90, g: 200, b: 250 });
    targetRef.current.dark = isDark ? 1 : 0;
  }, [accent, secondary, isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let running = !document.hidden;
    let width = 320;
    let height = 200;
    let curAccent: RGB = { ...targetRef.current.accent };
    let curSecondary: RGB = { ...targetRef.current.secondary };
    let curDark = targetRef.current.dark;
    let targetPx = 0.5;
    let targetPy = 0.35;
    let px = 0.5;
    let py = 0.35;

    const resize = () => {
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(240, window.innerHeight);
      const scale = Math.min(0.28, 380 / vw);
      width = Math.max(160, Math.round(vw * scale));
      height = Math.max(120, Math.round(vh * scale));
      canvas.width = width;
      canvas.height = height;
    };

    const onMove = (e: PointerEvent) => {
      targetPx = e.clientX / Math.max(1, window.innerWidth);
      targetPy = e.clientY / Math.max(1, window.innerHeight);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });

    const draw = (now: number) => {
      const t = now * 0.00024;
      curAccent = lerpRgb(curAccent, targetRef.current.accent, 0.06);
      curSecondary = lerpRgb(curSecondary, targetRef.current.secondary, 0.06);
      curDark = lerp(curDark, targetRef.current.dark, 0.07);
      px = lerp(px, targetPx, 0.04);
      py = lerp(py, targetPy, 0.04);

      const base = lerpRgb({ r: 235, g: 242, b: 252 }, { r: 6, g: 10, b: 20 }, curDark);
      ctx.fillStyle = rgba(base, 1);
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = curDark > 0.5 ? 'screen' : 'source-over';

      const pOffX = (px - 0.5) * width * 0.24;
      const pOffY = (py - 0.5) * height * 0.22;

      const pools = [
        {
          x: width * (0.26 + 0.16 * Math.sin(t * 1.1)) + pOffX,
          y: height * (0.3 + 0.16 * Math.cos(t * 0.9)) + pOffY,
          r: Math.max(width, height) * 0.62,
          c: curAccent,
          a: lerp(0.34, 0.44, curDark),
        },
        {
          x: width * (0.74 + 0.15 * Math.cos(t * 0.95 + 1.3)) - pOffX * 0.6,
          y: height * (0.7 + 0.16 * Math.sin(t * 1.05 + 0.6)) - pOffY * 0.5,
          r: Math.max(width, height) * 0.6,
          c: curSecondary,
          a: lerp(0.32, 0.38, curDark),
        },
        {
          x: px * width,
          y: py * height,
          r: Math.max(width, height) * 0.42,
          c: curDark > 0.5 ? curSecondary : { r: 255, g: 255, b: 255 },
          a: lerp(0.35, 0.18, curDark),
        },
      ];

      for (const p of pools) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, rgba(p.c, p.a));
        g.addColorStop(1, rgba(p.c, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.globalCompositeOperation = 'source-over';
      if (!prefersReduced && running) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running && !prefersReduced && !rafId) {
        rafId = requestAnimationFrame(draw);
      } else if (!running && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    draw(performance.now());
    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div
      className="ambient-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full" style={{ transform: 'scale(1.06)' }} />
      <div className="liquid-grain absolute inset-0 opacity-[0.03] dark:opacity-[0.045]" />
    </div>
  );
}
