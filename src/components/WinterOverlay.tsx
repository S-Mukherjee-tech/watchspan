import { useEffect, useId, useRef } from 'react';

interface WinterOverlayProps {
  enabled: boolean;
  isDark: boolean;
}

interface SnowflakeParticle {
  x: number;
  y: number;
  radius: number;
  layer: 0 | 1 | 2; // 0 = far soft bokeh, 1 = mid snow/crystal, 2 = crisp foreground crystal
  vy: number;
  vxBase: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  rotation: number;
  rotSpeed: number;
  crystalVariant: -1 | 0 | 1 | 2; // -1 = soft bokeh ball, 0..2 = intricate 6-point crystal
  twinklePhase: number;
  twinkleSpeed: number;
  driftX: number;
  driftY: number;
}

function createSoftFlakeSprite(isDark: boolean): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (isDark) {
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.28, 'rgba(224, 242, 254, 0.9)');
    g.addColorStop(0.6, 'rgba(186, 230, 253, 0.34)');
    g.addColorStop(1, 'rgba(186, 230, 253, 0)');
  } else {
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.32, 'rgba(219, 236, 255, 0.92)');
    g.addColorStop(0.64, 'rgba(125, 170, 224, 0.52)');
    g.addColorStop(1, 'rgba(125, 170, 224, 0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrystalSprite(isDark: boolean, variant: 0 | 1 | 2): HTMLCanvasElement {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size / 2;
  ctx.translate(half, half);

  // Crisp icy halo behind crystal so every snowflake reads clearly against glass
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.9);
  if (isDark) {
    halo.addColorStop(0, 'rgba(240, 249, 255, 0.56)');
    halo.addColorStop(0.45, 'rgba(186, 230, 253, 0.22)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    halo.addColorStop(0.48, 'rgba(125, 170, 224, 0.28)');
    halo.addColorStop(1, 'rgba(125, 170, 224, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.9, 0, Math.PI * 2);
  ctx.fill();

  const strokeMain = isDark ? 'rgba(250, 253, 255, 0.96)' : 'rgba(92, 138, 198, 0.92)';
  const strokeSub = isDark ? 'rgba(219, 242, 255, 0.88)' : 'rgba(120, 162, 214, 0.82)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const armLen = half * 0.76;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main spoke
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = variant === 2 ? 2.4 : 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLen);
    ctx.stroke();

    ctx.strokeStyle = strokeSub;

    if (variant === 0) {
      // Classic fernlike dendrite snowflake
      const branches = [
        { pos: 0.36, len: 8.5 },
        { pos: 0.62, len: 10.5 },
        { pos: 0.84, len: 6 },
      ];
      for (const b of branches) {
        const y = -armLen * b.pos;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-b.len, y - b.len * 0.72);
        ctx.lineTo(0, y);
        ctx.lineTo(b.len, y - b.len * 0.72);
        ctx.stroke();
      }
    } else if (variant === 1) {
      // Diamond plate crystalline star
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7.5, -armLen * 0.52);
      ctx.lineTo(0, -armLen * 0.34);
      ctx.lineTo(7.5, -armLen * 0.52);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-9, -armLen * 0.74);
      ctx.lineTo(0, -armLen * 0.6);
      ctx.lineTo(9, -armLen * 0.74);
      ctx.stroke();

      // Tiny crystalline diamond tip
      ctx.fillStyle = strokeMain;
      ctx.beginPath();
      ctx.moveTo(0, -armLen - 2);
      ctx.lineTo(3.2, -armLen + 2.8);
      ctx.lineTo(0, -armLen + 7);
      ctx.lineTo(-3.2, -armLen + 2.8);
      ctx.closePath();
      ctx.fill();
    } else {
      // Hexagonal core + crisp double chevrons
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -armLen * 0.52);
      ctx.lineTo(0, -armLen * 0.42);
      ctx.lineTo(6, -armLen * 0.52);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, -armLen * 0.8);
      ctx.lineTo(0, -armLen * 0.66);
      ctx.lineTo(10, -armLen * 0.8);
      ctx.stroke();

      // Inner hexagon facet edge
      ctx.strokeStyle = strokeMain;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -10.5);
      ctx.lineTo(9.1, -5.25);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Luminous crystal center
  ctx.fillStyle = isDark ? '#ffffff' : '#f8fbff';
  ctx.beginPath();
  ctx.arc(0, 0, variant === 2 ? 3.8 : 3.1, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function spawnFlake(
  width: number,
  height: number,
  layer: 0 | 1 | 2,
  scatterY: boolean
): SnowflakeParticle {
  const roll = Math.random();
  let crystalVariant: -1 | 0 | 1 | 2 = -1;
  if (layer === 2) {
    crystalVariant = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
  } else if (layer === 1 && roll < 0.34) {
    crystalVariant = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
  }

  if (layer === 0) {
    return {
      x: Math.random() * width,
      y: scatterY ? Math.random() * height : -12 - Math.random() * 48,
      radius: 2 + Math.random() * 2.8,
      layer,
      vy: 16 + Math.random() * 18,
      vxBase: -4 + Math.random() * 10,
      swayAmp: 8 + Math.random() * 14,
      swayFreq: 0.32 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.34 + Math.random() * 0.34,
      rotation: 0,
      rotSpeed: 0,
      crystalVariant: -1,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1 + Math.random() * 1.4,
      driftX: 0,
      driftY: 0,
    };
  }

  if (layer === 1) {
    const isCrystal = crystalVariant >= 0;
    return {
      x: Math.random() * width,
      y: scatterY ? Math.random() * height : -20 - Math.random() * 60,
      radius: isCrystal ? 8.5 + Math.random() * 5.5 : 4 + Math.random() * 3.8,
      layer,
      vy: 28 + Math.random() * 26,
      vxBase: -6 + Math.random() * 14,
      swayAmp: 14 + Math.random() * 20,
      swayFreq: 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      opacity: isCrystal ? 0.62 + Math.random() * 0.3 : 0.48 + Math.random() * 0.38,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.62,
      crystalVariant,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.2 + Math.random() * 1.8,
      driftX: 0,
      driftY: 0,
    };
  }

  // Layer 2: crisp, delicate foreground ice crystals gliding smoothly across open air
  return {
    x: Math.random() * width,
    y: scatterY ? Math.random() * height : -36 - Math.random() * 80,
    radius: 12.5 + Math.random() * 8.5,
    layer,
    vy: 36 + Math.random() * 26,
    vxBase: -8 + Math.random() * 18,
    swayAmp: 20 + Math.random() * 28,
    swayFreq: 0.34 + Math.random() * 0.42,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.48 + Math.random() * 0.32,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.44,
    crystalVariant,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.4 + Math.random() * 2,
    driftX: 0,
    driftY: 0,
  };
}

/** Delicate etched ice-fern frost filigree for top corners */
function CornerFrost({ className = '', isDark }: { className?: string; isDark: boolean }) {
  const uid = useId();
  const glowId = `frostGlow-${uid}`;
  const stroke = isDark ? 'rgba(219, 240, 255, 0.34)' : 'rgba(116, 162, 218, 0.36)';
  const strokeSoft = isDark ? 'rgba(186, 230, 253, 0.18)' : 'rgba(148, 190, 235, 0.24)';

  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={glowId} cx="0%" cy="0%" r="90%">
          <stop offset="0%" stopColor={isDark ? 'rgba(214,240,255,0.22)' : 'rgba(255,255,255,0.75)'} />
          <stop offset="48%" stopColor={isDark ? 'rgba(125,211,252,0.08)' : 'rgba(186,224,255,0.24)'} />
          <stop offset="100%" stopColor="rgba(186,230,253,0)" />
        </radialGradient>
      </defs>
      <rect width="220" height="220" fill={`url(#${glowId})`} />

      {/* Sweeping frost tendrils from corner */}
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M 0 2 Q 58 18 118 8 Q 152 3 184 20" stroke={stroke} strokeWidth="1.25" />
        <path d="M 2 0 Q 16 62 10 124 Q 6 160 22 192" stroke={stroke} strokeWidth="1.25" />
        <path d="M 0 0 Q 48 48 92 78 Q 112 92 128 118" stroke={strokeSoft} strokeWidth="1.15" />

        {/* Crystal fern sprigs */}
        <path d="M 38 12 L 50 28 M 58 14 L 74 26 M 84 12 L 96 28 M 118 8 L 132 24 M 152 10 L 164 26" stroke={strokeSoft} strokeWidth="1" />
        <path d="M 10 42 L 26 52 M 12 68 L 28 80 M 10 98 L 26 112 M 10 132 L 24 146" stroke={strokeSoft} strokeWidth="1" />
        <path d="M 34 34 L 46 22 M 34 34 L 22 46 M 62 56 L 78 48 M 62 56 L 52 72" stroke={stroke} strokeWidth="1.05" />

        {/* Corner crystalline star cluster */}
        <g transform="translate(36 32)" stroke={stroke} strokeWidth="1.1">
          <line x1="-11" y1="0" x2="11" y2="0" />
          <line x1="0" y1="-11" x2="0" y2="11" />
          <line x1="-7.5" y1="-7.5" x2="7.5" y2="7.5" />
          <line x1="-7.5" y1="7.5" x2="7.5" y2="-7.5" />
        </g>
        <g transform="translate(96 26)" stroke={strokeSoft} strokeWidth="0.95">
          <line x1="-6" y1="0" x2="6" y2="0" />
          <line x1="0" y1="-6" x2="0" y2="6" />
          <line x1="-4.2" y1="-4.2" x2="4.2" y2="4.2" />
          <line x1="-4.2" y1="4.2" x2="4.2" y2="-4.2" />
        </g>
        <g transform="translate(24 94)" stroke={strokeSoft} strokeWidth="0.95">
          <line x1="-6.5" y1="0" x2="6.5" y2="0" />
          <line x1="0" y1="-6.5" x2="0" y2="6.5" />
          <line x1="-4.5" y1="-4.5" x2="4.5" y2="4.5" />
          <line x1="-4.5" y1="4.5" x2="4.5" y2="-4.5" />
        </g>
      </g>
    </svg>
  );
}

export function WinterOverlay({ enabled, isDark }: WinterOverlayProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(isDark);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    if (!enabled) return;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;
    const bgCtx = bgCanvas.getContext('2d');
    const fgCtx = fgCanvas.getContext('2d');
    if (!bgCtx || !fgCtx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    let softDark = createSoftFlakeSprite(true);
    let softLight = createSoftFlakeSprite(false);
    let crystalsDark: HTMLCanvasElement[] = [
      createCrystalSprite(true, 0),
      createCrystalSprite(true, 1),
      createCrystalSprite(true, 2),
    ];
    let crystalsLight: HTMLCanvasElement[] = [
      createCrystalSprite(false, 0),
      createCrystalSprite(false, 1),
      createCrystalSprite(false, 2),
    ];

    const calcCounts = (w: number, h: number) => {
      const area = (w * h) / 10000;
      const bgCount = Math.max(55, Math.min(135, Math.round(area * 0.85)));
      const fgCount = Math.max(12, Math.min(26, Math.round(area * 0.16)));
      return { bgCount, fgCount };
    };

    let bgFlakes: SnowflakeParticle[] = [];
    let fgFlakes: SnowflakeParticle[] = [];

    const initFlakes = () => {
      const { bgCount, fgCount } = calcCounts(width, height);
      bgFlakes = Array.from({ length: bgCount }, (_, i) =>
        spawnFlake(width, height, i % 3 === 0 ? 1 : 0, true)
      );
      fgFlakes = Array.from({ length: fgCount }, () =>
        spawnFlake(width, height, 2, true)
      );
    };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;

      bgCanvas.width = Math.round(width * dpr);
      bgCanvas.height = Math.round(height * dpr);
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      fgCanvas.width = Math.round(width * dpr);
      fgCanvas.height = Math.round(height * dpr);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (bgFlakes.length === 0) {
        initFlakes();
      } else {
        const { bgCount, fgCount } = calcCounts(width, height);
        while (bgFlakes.length < bgCount) {
          bgFlakes.push(spawnFlake(width, height, bgFlakes.length % 3 === 0 ? 1 : 0, true));
        }
        bgFlakes.length = bgCount;

        while (fgFlakes.length < fgCount) {
          fgFlakes.push(spawnFlake(width, height, 2, true));
        }
        fgFlakes.length = fgCount;
      }
    };

    resize();

    let pointerX = -1000;
    let pointerY = -1000;
    let pointerVx = 0;
    let lastPtrX = -1000;

    const onPointerMove = (e: PointerEvent) => {
      if (lastPtrX > -500) {
        const dx = e.clientX - lastPtrX;
        pointerVx = Math.max(-55, Math.min(55, pointerVx * 0.72 + dx * 0.5));
      }
      pointerX = e.clientX;
      pointerY = e.clientY;
      lastPtrX = e.clientX;
    };

    const onPointerLeave = () => {
      pointerX = -1000;
      pointerY = -1000;
      lastPtrX = -1000;
    };

    const drawLayer = (
      ctx: CanvasRenderingContext2D,
      list: SnowflakeParticle[],
      dt: number,
      t: number,
      globalGust: number,
      isStatic: boolean
    ) => {
      ctx.clearRect(0, 0, width, height);
      const isDarkNow = darkRef.current;
      const softSprite = isDarkNow ? softDark : softLight;
      const crystalSet = isDarkNow ? crystalsDark : crystalsLight;

      for (let i = 0; i < list.length; i++) {
        const f = list[i];

        if (!isStatic) {
          const depthFactor = f.layer === 0 ? 0.5 : f.layer === 1 ? 0.9 : 1.35;

          if (pointerX > -500 && f.layer > 0) {
            const dx = f.x - pointerX;
            const dy = f.y - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 25600 && distSq > 4) {
              const dist = Math.sqrt(distSq);
              const push = (1 - dist / 160) * 1.45 * depthFactor;
              f.driftX += ((dx / dist) * push + pointerVx * 0.055) * dt * 18;
              f.driftY += (dy / dist) * push * 0.4 * dt * 14;
            }
          }

          f.driftX *= 0.96;
          f.driftY *= 0.95;

          f.y += (f.vy + f.driftY) * dt;
          f.x += (f.vxBase + globalGust * depthFactor + f.driftX) * dt;
          f.rotation += f.rotSpeed * dt;

          const margin = f.radius + f.swayAmp + 22;
          if (f.x > width + margin) f.x = -margin;
          else if (f.x < -margin) f.x = width + margin;

          if (f.y > height + f.radius + 20) {
            list[i] = spawnFlake(width, height, f.layer, false);
            continue;
          }
        }

        const sway = isStatic ? 0 : Math.sin(t * f.swayFreq + f.phase) * f.swayAmp;
        const twinkle = 0.86 + Math.sin(t * f.twinkleSpeed + f.twinklePhase) * 0.14;
        const drawX = f.x + sway;
        const size = f.radius * 2;
        const sprite = f.crystalVariant >= 0 ? crystalSet[f.crystalVariant] : softSprite;

        ctx.globalAlpha = Math.min(1, f.opacity * twinkle * (isDarkNow ? 1 : 0.92));
        if (f.crystalVariant >= 0) {
          ctx.save();
          ctx.translate(drawX, f.y);
          ctx.rotate(f.rotation);
          ctx.drawImage(sprite, -f.radius, -f.radius, size, size);
          ctx.restore();
        } else {
          ctx.drawImage(sprite, drawX - f.radius, f.y - f.radius, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    let rafId = 0;
    let lastTime = performance.now();
    let hidden = document.hidden;

    const tick = (now: number) => {
      if (hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;
      const globalGust = Math.sin(t * 0.18) * 14 + Math.sin(t * 0.08 + 1.4) * 8;
      pointerVx *= 0.94;

      drawLayer(bgCtx, bgFlakes, dt, t, globalGust, false);
      drawLayer(fgCtx, fgFlakes, dt, t, globalGust, false);

      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      hidden = document.hidden;
      if (hidden) {
        cancelAnimationFrame(rafId);
      } else if (!prefersReduced) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (prefersReduced) {
      drawLayer(bgCtx, bgFlakes, 0, 0, 0, true);
      drawLayer(fgCtx, fgFlakes, 0, 0, 0, true);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      softDark = document.createElement('canvas');
      softLight = document.createElement('canvas');
      crystalsDark = [];
      crystalsLight = [];
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      {/* Background chilly winter atmosphere, aurora sheen, frost mist & abundant snowfall */}
      <div
        className="winter-overlay pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Crisp arctic horizon & subtle festive champagne-gold twinkle wash */}
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            background: isDark
              ? [
                  'radial-gradient(ellipse 75% 42% at 15% 0%, rgba(125, 211, 252, 0.22) 0%, transparent 62%)',
                  'radial-gradient(ellipse 70% 38% at 86% 2%, rgba(224, 242, 254, 0.16) 0%, transparent 60%)',
                  'radial-gradient(ellipse 46% 30% at 52% -2%, rgba(254, 243, 199, 0.10) 0%, transparent 62%)',
                  'radial-gradient(ellipse 90% 24% at 50% 102%, rgba(186, 230, 253, 0.16) 0%, transparent 68%)',
                ].join(', ')
              : [
                  'radial-gradient(ellipse 75% 42% at 15% 0%, rgba(255, 255, 255, 0.72) 0%, transparent 64%)',
                  'radial-gradient(ellipse 70% 40% at 86% 2%, rgba(147, 197, 253, 0.34) 0%, transparent 62%)',
                  'radial-gradient(ellipse 46% 28% at 52% -2%, rgba(254, 243, 199, 0.22) 0%, transparent 64%)',
                  'radial-gradient(ellipse 90% 24% at 50% 102%, rgba(255, 255, 255, 0.65) 0%, transparent 68%)',
                ].join(', '),
          }}
        />
        <canvas ref={bgCanvasRef} className="block h-full w-full" />
      </div>

      {/* Subtle foreground etched ice corners + crisp rotating 6-point snow crystals */}
      <div
        className="winter-overlay pointer-events-none fixed inset-0 z-30 overflow-hidden"
        aria-hidden="true"
      >
        {/* Top-left & top-right delicate frozen glass filigree */}
        <CornerFrost
          isDark={isDark}
          className="absolute left-0 top-0 h-44 w-44 sm:h-56 sm:w-56 lg:h-64 lg:w-64"
        />
        <CornerFrost
          isDark={isDark}
          className="absolute right-0 top-0 h-44 w-44 -scale-x-100 sm:h-56 sm:w-56 lg:h-64 lg:w-64"
        />

        {/* Delicate bottom snowy frost haze */}
        <div
          className="absolute inset-x-0 bottom-0 h-20"
          style={{
            background: isDark
              ? 'linear-gradient(0deg, rgba(214, 238, 255, 0.08) 0%, transparent 100%)'
              : 'linear-gradient(0deg, rgba(255, 255, 255, 0.45) 0%, transparent 100%)',
          }}
        />

        <canvas ref={fgCanvasRef} className="block h-full w-full" />
      </div>
    </>
  );
}
