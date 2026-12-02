import React, { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BackdropStyle, NeonPalette, PALETTE_THEMES } from '../types/clock';

interface SynthwaveBackdropProps {
  palette: NeonPalette;
  backdropStyle: BackdropStyle;
  ecoMode: boolean;
  scanlines?: boolean;
  minimalMode?: boolean;
  colorTransitionMs?: number;
  backdropTransitionMs?: number;
}

const IS_HANDHELD_X55 =
  typeof window !== 'undefined' && Boolean(window.x55Host?.isHandheld);
const HANDHELD_CANVAS_SCALE = IS_HANDHELD_X55 ? 0.55 : 1;
const HANDHELD_MIN_FRAME_MS = IS_HANDHELD_X55 ? 32 : 0;

function applyScaledCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  logicalW: number,
  logicalH: number,
  scale = HANDHELD_CANVAS_SCALE
) {
  canvas.width = Math.max(240, Math.round(logicalW * scale));
  canvas.height = Math.max(120, Math.round(logicalH * scale));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [120, 140, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpRgbCss(a: [number, number, number], b: [number, number, number], t: number, alpha: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function lerpRgbTuple(
  cur: [number, number, number],
  target: [number, number, number],
  alpha: number
): [number, number, number] {
  return [
    cur[0] + (target[0] - cur[0]) * alpha,
    cur[1] + (target[1] - cur[1]) * alpha,
    cur[2] + (target[2] - cur[2]) * alpha,
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface LiveRgbState {
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  skyTopRgb: [number, number, number];
  skyMidRgb: [number, number, number];
  skyHorizonRgb: [number, number, number];
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

function buildLiveRgbState(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  skyTop = '#03071c',
  skyMid = '#070f36',
  skyHorizon = '#2a0f4a'
): LiveRgbState {
  return {
    primaryRgb: parseHexRgb(primaryHex),
    secondaryRgb: parseHexRgb(secondaryHex),
    accentRgb: parseHexRgb(accentHex),
    skyTopRgb: parseHexRgb(skyTop),
    skyMidRgb: parseHexRgb(skyMid),
    skyHorizonRgb: parseHexRgb(skyHorizon),
    primaryHex,
    secondaryHex,
    accentHex,
  };
}

let activeCanvasColorDurationSec = 1.0;

function cloneLiveRgbState(src: LiveRgbState): LiveRgbState {
  return {
    primaryRgb: [...src.primaryRgb],
    secondaryRgb: [...src.secondaryRgb],
    accentRgb: [...src.accentRgb],
    skyTopRgb: [...src.skyTopRgb],
    skyMidRgb: [...src.skyMidRgb],
    skyHorizonRgb: [...src.skyHorizonRgb],
    primaryHex: src.primaryHex,
    secondaryHex: src.secondaryHex,
    accentHex: src.accentHex,
  };
}

function useSmoothThemeRef(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  skyTop = '#03071c',
  skyMid = '#070f36',
  skyHorizon = '#2a0f4a'
) {
  const initial = buildLiveRgbState(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
  const fromRef = useRef<LiveRgbState>(cloneLiveRgbState(initial));
  const toRef = useRef<LiveRgbState>(cloneLiveRgbState(initial));
  const currentRef = useRef<LiveRgbState>(cloneLiveRgbState(initial));
  const progressRef = useRef<number>(1);
  const durationSecRef = useRef<number>(activeCanvasColorDurationSec);
  const targetKeyRef = useRef<string>(`${primaryHex}|${secondaryHex}|${accentHex}|${skyTop}|${skyMid}|${skyHorizon}`);

  const nextKey = `${primaryHex}|${secondaryHex}|${accentHex}|${skyTop}|${skyMid}|${skyHorizon}`;
  if (nextKey !== targetKeyRef.current) {
    fromRef.current = cloneLiveRgbState(currentRef.current);
    toRef.current = buildLiveRgbState(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
    targetKeyRef.current = nextKey;
    durationSecRef.current = Math.max(0.08, activeCanvasColorDurationSec);
    progressRef.current = 0;
  }

  const stepColors = useRef((dt: number, snap = false): LiveRgbState => {
    const from = fromRef.current;
    const to = toRef.current;
    const cur = currentRef.current;

    if (snap) {
      progressRef.current = 1;
      currentRef.current = cloneLiveRgbState(to);
      return currentRef.current;
    }

    if (progressRef.current < 1) {
      progressRef.current = Math.min(1, progressRef.current + dt / durationSecRef.current);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * progressRef.current);
      cur.primaryRgb = lerpRgbTuple(from.primaryRgb, to.primaryRgb, ease);
      cur.secondaryRgb = lerpRgbTuple(from.secondaryRgb, to.secondaryRgb, ease);
      cur.accentRgb = lerpRgbTuple(from.accentRgb, to.accentRgb, ease);
      cur.skyTopRgb = lerpRgbTuple(from.skyTopRgb, to.skyTopRgb, ease);
      cur.skyMidRgb = lerpRgbTuple(from.skyMidRgb, to.skyMidRgb, ease);
      cur.skyHorizonRgb = lerpRgbTuple(from.skyHorizonRgb, to.skyHorizonRgb, ease);
      cur.primaryHex = rgbToHex(cur.primaryRgb);
      cur.secondaryHex = rgbToHex(cur.secondaryRgb);
      cur.accentHex = rgbToHex(cur.accentRgb);
    }

    return cur;
  });

  return stepColors;
}

const StarWarpCanvas: React.FC<{ primaryHex: string; accentHex: string; ecoMode: boolean }> = ({
  primaryHex,
  accentHex,
  ecoMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, primaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const starCount = 160;
    const stars = Array.from({ length: starCount }).map((_, idx) => ({
      x: (Math.random() - 0.5) * 1600,
      y: (Math.random() - 0.5) * 900,
      z: Math.random() * 1200 + 80,
      role: idx % 3,
    }));

    const renderFrame = (animate: boolean, dt = 0.016) => {
      const c = stepColors.current(dt, !animate);
      const w = logicalW;
      const h = logicalH;
      const cx = w / 2;
      const cy = h * 0.48;
      const frameScale = Math.min(3, dt * 60);

      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        if (animate) {
          s.z -= (ecoMode ? 1.2 : 5.5) * frameScale;
          if (s.z <= 12) {
            s.x = (Math.random() - 0.5) * 1600;
            s.y = (Math.random() - 0.5) * 900;
            s.z = 1200;
          }
        }

        const k = 420 / s.z;
        const px = cx + s.x * k;
        const py = cy + s.y * k;

        const prevK = 420 / (s.z + (animate && !ecoMode ? 28 : 4));
        const pxPrev = cx + s.x * prevK;
        const pyPrev = cy + s.y * prevK;

        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;

        const alpha = Math.min(1, Math.max(0.15, 1 - s.z / 1200));
        ctx.strokeStyle = s.role === 0 ? c.primaryHex : s.role === 1 ? c.accentHex : '#e0e7ff';
        ctx.globalAlpha = ecoMode ? alpha * 0.45 : alpha * 0.85;
        ctx.lineWidth = Math.max(1, (1 - s.z / 1200) * 2.6);
        ctx.beginPath();
        ctx.moveTo(pxPrev, pyPrev);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    repaintEcoRef.current = () => renderFrame(false);

    if (ecoMode) {
      renderFrame(false);
    } else {
      const loop = (now: number) => {
        if (HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
          rafId = requestAnimationFrame(loop);
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        renderFrame(true, dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const SynthWaveCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let lastTime = performance.now();
    let logicalW = 1280;
    let logicalH = 720;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const waves: Array<{
      amp: number;
      freq: number;
      speed: number;
      offset: number;
      role: 'primary' | 'secondary' | 'accent';
      alpha: number;
      yFactor: number;
    }> = [
      { amp: 34, freq: 0.0052, speed: 0.022, offset: 0, role: 'primary', alpha: 0.75, yFactor: 0.68 },
      { amp: 24, freq: 0.0074, speed: 0.017, offset: 1.8, role: 'secondary', alpha: 0.6, yFactor: 0.72 },
      { amp: 18, freq: 0.0095, speed: 0.028, offset: 3.4, role: 'accent', alpha: 0.52, yFactor: 0.76 },
      { amp: 42, freq: 0.0036, speed: 0.012, offset: 5.1, role: 'primary', alpha: 0.28, yFactor: 0.8 },
    ];

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);
      const w = logicalW;
      const h = logicalH;
      ctx.clearRect(0, 0, w, h);

      waves.forEach((wv) => {
        const wvColor =
          wv.role === 'primary' ? c.primaryHex : wv.role === 'secondary' ? c.secondaryHex : c.accentHex;
        ctx.beginPath();
        const baseY = h * wv.yFactor;
        for (let x = 0; x <= w; x += 8) {
          const env = Math.sin((x / w) * Math.PI);
          const y =
            baseY +
            Math.sin(x * wv.freq + phase * (wv.speed * 40) + wv.offset) * wv.amp * (0.45 + env * 0.85);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wvColor;
        if (!ecoMode) {
          ctx.globalAlpha = wv.alpha * 0.2;
          ctx.lineWidth = 7.5;
          ctx.stroke();
        }
        ctx.globalAlpha = ecoMode ? wv.alpha * 0.45 : wv.alpha;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = wvColor;
        ctx.globalAlpha = ecoMode ? 0.02 : 0.055;
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      if (!ecoMode) {
        phase += 0.025 * Math.min(3, dt * 60);
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const MatrixRainCanvas: React.FC<{
  primaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, primaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const glyphs = '0185NEONX55<>+*#';
    const colSize = 26;
    let drops: Array<{ y: number; speed: number; accent: boolean }> = [];
    let logicalW = 1280;
    let logicalH = 720;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
      const cols = Math.ceil(logicalW / colSize);
      drops = Array.from({ length: cols }).map((_, idx) => ({
        y: (idx * 7) % (logicalH / colSize),
        speed: 0.14 + ((idx * 13) % 7) * 0.03,
        accent: idx % 4 === 0,
      }));
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let frameCount = 0;
    let lastTime = performance.now();

    const drawStatic = () => {
      const c = stepColors.current(0, true);
      const w = logicalW;
      const h = logicalH;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '600 14px "JetBrains Mono", monospace';
      drops.forEach((d, cIdx) => {
        const x = cIdx * colSize + 8;
        for (let k = 0; k < 6; k++) {
          const y = ((d.y - k) * colSize) % h;
          if (y < 0) continue;
          ctx.fillStyle = d.accent ? c.accentHex : c.primaryHex;
          ctx.globalAlpha = Math.max(0.06, (0.42 - k * 0.06) * (ecoMode ? 0.5 : 1));
          const ch = glyphs[(cIdx + k) % glyphs.length];
          ctx.fillText(ch, x, y);
        }
      });
      ctx.globalAlpha = 1;
    };

    repaintEcoRef.current = drawStatic;

    if (ecoMode) {
      drawStatic();
    } else {
      const loop = (now: number) => {
        if (HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
          rafId = requestAnimationFrame(loop);
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const frameScale = Math.min(3, dt * 60);
        const c = stepColors.current(dt);
        frameCount += frameScale;
        const w = logicalW;
        const h = logicalH;
        ctx.clearRect(0, 0, w, h);
        ctx.font = '600 14px "JetBrains Mono", monospace';

        drops.forEach((d, cIdx) => {
          d.y += d.speed * frameScale;
          if (d.y * colSize > h + 220) {
            d.y = -4;
          }
          const x = cIdx * colSize + 8;
          for (let trail = 0; trail < 9; trail++) {
            const py = (d.y - trail) * colSize;
            if (py < 0 || py > h) continue;
            const fade = Math.max(0, 1 - trail / 9);
            ctx.fillStyle = trail === 0 ? '#e0e7ff' : d.accent ? c.accentHex : c.primaryHex;
            ctx.globalAlpha = trail === 0 ? 0.65 : fade * 0.36;
            const ch = glyphs[(cIdx * 3 + trail + Math.floor(frameCount / 14)) % glyphs.length];
            ctx.fillText(ch, x, py);
          }
        });
        ctx.globalAlpha = 1;
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const NeonTunnelCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let progress = 0;
    let lastTime = performance.now();
    const sides = 8;
    const ringCount = 12;

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const w = logicalW;
      const h = logicalH;
      const cx = w / 2;
      const cy = h * 0.48;
      const maxR = Math.hypot(w, h) * 0.65;

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = c.secondaryHex;
      ctx.lineWidth = 1;
      ctx.globalAlpha = ecoMode ? 0.1 : 0.18;
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2 + Math.PI / 8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
        ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
        ctx.stroke();
      }

      for (let i = 0; i < ringCount; i++) {
        const t = ((i / ringCount) + progress) % 1;
        const depth = Math.pow(t, 2.35);
        const r = 18 + depth * maxR;
        ctx.beginPath();
        for (let s = 0; s <= sides; s++) {
          const ang = (s / sides) * Math.PI * 2 + Math.PI / 8;
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r * 0.72;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = i % 2 === 0 ? c.primaryHex : c.accentHex;
        ctx.globalAlpha = Math.min(0.65, depth * (ecoMode ? 0.35 : 0.78));
        ctx.lineWidth = 1 + depth * 2.2;
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      if (!ecoMode) {
        progress = (progress + 0.0028 * Math.min(3, dt * 60)) % 1;
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const AuroraCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const raysCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lakeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const skyCanvas = skyCanvasRef.current;
    const raysCanvas = raysCanvasRef.current;
    const lakeCanvas = lakeCanvasRef.current;
    if (!skyCanvas || !raysCanvas || !lakeCanvas) return;
    const skyCtx = skyCanvas.getContext('2d');
    const raysCtx = raysCanvas.getContext('2d');
    const lakeCtx = lakeCanvas.getContext('2d');
    if (!skyCtx || !raysCtx || !lakeCtx) return;

    let logicalW = 1280;
    let logicalH = 720;
    let lakeLogicalH = 115;
    const resize = () => {
      const parent = skyCanvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      lakeLogicalH = Math.max(80, Math.round(logicalH * 0.16));
      applyScaledCanvas(skyCanvas, skyCtx, logicalW, logicalH);
      applyScaledCanvas(raysCanvas, raysCtx, logicalW, logicalH);
      applyScaledCanvas(lakeCanvas, lakeCtx, logicalW, lakeLogicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let time = 0;
    let lastTime = performance.now();

    const curtains: Array<{
      baseY: number;
      amp: number;
      freq: number;
      speed: number;
      height: number;
      roleA: 'primary' | 'secondary' | 'accent';
      roleB: 'primary' | 'secondary' | 'accent';
      alpha: number;
    }> = [
      { baseY: 0.48, amp: 44, freq: 0.004, speed: 0.62, height: 0.42, roleA: 'accent', roleB: 'secondary', alpha: 0.3 },
      { baseY: 0.56, amp: 36, freq: 0.0052, speed: -0.48, height: 0.38, roleA: 'primary', roleB: 'accent', alpha: 0.24 },
      { baseY: 0.41, amp: 48, freq: 0.0031, speed: 0.35, height: 0.34, roleA: 'secondary', roleB: 'primary', alpha: 0.192 },
    ];

    const sharpRays = Array.from({ length: 18 }).map((_, idx) => ({
      xNorm: ((idx * 0.6180339 + 0.07) % 0.92) + 0.04,
      curtainIdx: idx % curtains.length,
      phase: idx * 1.37,
      pulseSpeed: 0.32 + (idx % 5) * 0.09,
      driftSpeed: (idx % 2 === 0 ? 1 : -1) * (0.005 + (idx % 4) * 0.002),
      width: 1.4 + (idx % 3) * 0.9,
      heightScale: 0.72 + (idx % 4) * 0.11,
    }));

    const pickRole = (c: LiveRgbState, r: 'primary' | 'secondary' | 'accent') =>
      r === 'primary' ? c.primaryHex : r === 'secondary' ? c.secondaryHex : c.accentHex;

    const drawFrame = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const w = logicalW;
      const h = logicalH;
      skyCtx.clearRect(0, 0, w, h);
      raysCtx.clearRect(0, 0, w, h);

      skyCtx.save();
      skyCtx.globalCompositeOperation = 'lighter';

      curtains.forEach((curtain, cIdx) => {
        const colorA = pickRole(c, curtain.roleA);
        const colorB = pickRole(c, curtain.roleB);
        const step = 9;
        for (let x = -step; x <= w + step; x += step) {
          const wave1 = Math.sin(x * curtain.freq + time * curtain.speed + cIdx * 1.9);
          const wave2 = Math.cos(x * curtain.freq * 1.65 - time * curtain.speed * 0.65 + cIdx);
          const bottomY = h * curtain.baseY + (wave1 * 0.65 + wave2 * 0.35) * curtain.amp;

          const striation =
            0.48 +
            0.52 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.085 - time * 1.9 + cIdx * 2.1), 1.4);
          const shimmer =
            0.52 +
            0.48 * Math.sin(x * 0.017 - time * 1.4 + cIdx * 2.4) * Math.cos(x * 0.009 + time * 0.9);
          const colHeight = h * curtain.height * (0.68 + shimmer * 0.42);
          const topY = Math.max(4, bottomY - colHeight);

          const grad = skyCtx.createLinearGradient(x, bottomY, x, topY);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.14, colorA);
          grad.addColorStop(0.58, colorB);
          grad.addColorStop(1, 'rgba(0,0,0,0)');

          skyCtx.globalAlpha =
            (ecoMode ? 0.45 : 1) * curtain.alpha * (0.35 + striation * 0.65) * (0.65 + shimmer * 0.45);
          skyCtx.fillStyle = grad;
          skyCtx.fillRect(x, topY, step - 1, bottomY - topY);

          if (striation > 0.78) {
            const rayGrad = skyCtx.createLinearGradient(x, bottomY, x, topY + colHeight * 0.12);
            rayGrad.addColorStop(0, 'rgba(0,0,0,0)');
            rayGrad.addColorStop(0.28, colorA);
            rayGrad.addColorStop(0.75, colorB);
            rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
            skyCtx.globalAlpha = (ecoMode ? 0.075 : 0.195) * ((striation - 0.78) / 0.22);
            skyCtx.fillStyle = rayGrad;
            skyCtx.fillRect(x + 2, topY + colHeight * 0.1, 3, colHeight * 0.86);
          }
        }
      });
      skyCtx.restore();
      skyCtx.globalAlpha = 1;

      raysCtx.save();
      raysCtx.globalCompositeOperation = 'lighter';
      sharpRays.forEach((ray) => {
        const curtain = curtains[ray.curtainIdx];
        const colorA = pickRole(c, curtain.roleA);
        const colorB = pickRole(c, curtain.roleB);
        const pulse = Math.pow(Math.max(0, Math.sin(time * ray.pulseSpeed + ray.phase)), 5);
        if (pulse < 0.04) return;

        const rx = (((ray.xNorm + time * ray.driftSpeed) % 1 + 1) % 1) * w;
        const wave1 = Math.sin(rx * curtain.freq + time * curtain.speed + ray.curtainIdx * 1.9);
        const wave2 = Math.cos(rx * curtain.freq * 1.65 - time * curtain.speed * 0.65 + ray.curtainIdx);
        const bottomY = h * curtain.baseY + (wave1 * 0.65 + wave2 * 0.35) * curtain.amp;
        const colHeight = h * curtain.height * ray.heightScale;
        const topY = Math.max(4, bottomY - colHeight);

        const rayGrad = raysCtx.createLinearGradient(rx, bottomY, rx, topY);
        rayGrad.addColorStop(0, 'rgba(0,0,0,0)');
        rayGrad.addColorStop(0.18, colorA);
        rayGrad.addColorStop(0.55, '#e0f2fe');
        rayGrad.addColorStop(0.84, colorB);
        rayGrad.addColorStop(1, 'rgba(0,0,0,0)');

        raysCtx.globalAlpha = (ecoMode ? 0.1 : 0.41) * pulse;
        raysCtx.fillStyle = rayGrad;
        raysCtx.fillRect(rx - ray.width * 0.5, topY, ray.width, bottomY - topY);
      });
      raysCtx.restore();
      raysCtx.globalAlpha = 1;

      const lw = logicalW;
      const lh = lakeLogicalH;
      lakeCtx.clearRect(0, 0, lw, lh);

      const waterGrad = lakeCtx.createLinearGradient(0, 0, 0, lh);
      waterGrad.addColorStop(0, 'rgba(7, 17, 58, 0.52)');
      waterGrad.addColorStop(0.55, 'rgba(4, 9, 34, 0.84)');
      waterGrad.addColorStop(1, '#020515');
      lakeCtx.fillStyle = waterGrad;
      lakeCtx.fillRect(0, 0, lw, lh);

      const rows = 14;
      for (let r = 0; r < rows; r++) {
        const yNorm = r / rows;
        const ry = yNorm * lh;
        const rowH = Math.max(1.5, lh / rows - 1);
        const rippleWave = Math.sin(time * 1.9 + r * 0.95);
        const segW = 48;

        for (let x = 0; x < lw; x += segW) {
          const shimmerX = Math.sin(x * 0.011 + time * 0.85 + r * 0.6) * 0.5 + 0.5;
          const color = (r + Math.floor(x / segW)) % 2 === 0 ? c.accentHex : c.primaryHex;
          const fade = (1 - yNorm * 0.72) * (ecoMode ? 0.042 : 0.114) * (0.4 + shimmerX * 0.7);
          const xOffset = rippleWave * (4 + yNorm * 8);

          lakeCtx.fillStyle = color;
          lakeCtx.globalAlpha = fade;
          lakeCtx.fillRect(x + xOffset, ry, segW * 0.68, rowH * 0.55);
        }

        lakeCtx.strokeStyle = 'rgba(191, 219, 254, 0.12)';
        lakeCtx.globalAlpha = (1 - yNorm * 0.65) * (ecoMode ? 0.14 : 0.28);
        lakeCtx.lineWidth = 1;
        lakeCtx.beginPath();
        for (let x = 0; x <= lw; x += 28) {
          const wy = ry + Math.sin(x * 0.018 + time * 1.6 + r * 1.4) * (1.2 + yNorm * 1.6);
          if (x === 0) lakeCtx.moveTo(x, wy);
          else lakeCtx.lineTo(x, wy);
        }
        lakeCtx.stroke();
      }
      lakeCtx.globalAlpha = 1;

      if (!ecoMode) {
        time += 0.014 * Math.min(3, dt * 60);
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    repaintEcoRef.current = () => drawFrame();
    drawFrame();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return (
    <>
      <canvas ref={skyCanvasRef} className="absolute inset-0 w-full h-full blur-[4px] opacity-92" />
      <canvas ref={raysCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <canvas ref={lakeCanvasRef} className="absolute inset-x-0 bottom-0 w-full h-[16%]" />
    </>
  );
};

const NeonHighwayCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let flyZ = 0;
    let lastTime = performance.now();
    const totalDepth = 24;

    const drawStreetLamp = (
      x: number,
      groundY: number,
      scale: number,
      alpha: number,
      side: -1 | 1,
      cAccent: string
    ) => {
      const poleH = 128 * scale;
      const armLen = 26 * scale * -side; // overhangs slightly inward toward road
      const topY = groundY - poleH;
      const headX = x + armLen;
      const headY = topY + 3 * scale;

      ctx.save();
      ctx.globalAlpha = alpha * (ecoMode ? 0.55 : 0.92);

      // Sleek curved cyber streetlamp pole
      ctx.strokeStyle = 'rgba(148, 163, 214, 0.72)';
      ctx.lineWidth = Math.max(1.2, 2.8 * scale);
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, topY + 12 * scale);
      ctx.quadraticCurveTo(x, topY, headX, headY);
      ctx.stroke();

      // Soft downward light cone onto the highway shoulder
      if (!ecoMode && scale > 0.26) {
        const coneGrad = ctx.createRadialGradient(headX, headY, 2 * scale, headX, groundY, poleH * 0.9);
        coneGrad.addColorStop(0, `${cAccent}38`);
        coneGrad.addColorStop(0.45, `${cAccent}12`);
        coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(headX - 4 * scale, headY);
        ctx.lineTo(headX + 4 * scale, headY);
        ctx.lineTo(headX + 38 * scale, groundY);
        ctx.lineTo(headX - 38 * scale, groundY);
        ctx.closePath();
        ctx.fill();
      }

      // Glowing lamp fixture + bright core (fast radial halo instead of shadowBlur)
      if (!ecoMode) {
        ctx.fillStyle = `${cAccent}55`;
        ctx.beginPath();
        ctx.ellipse(headX, headY, Math.max(4, 12 * scale), Math.max(2.5, 5.5 * scale), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(headX, headY, Math.max(2, 6.5 * scale), Math.max(1.2, 2.8 * scale), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawVariedTree = (
      x: number,
      groundY: number,
      scale: number,
      alpha: number,
      side: -1 | 1,
      seed: number,
      cPrimary: string,
      cSecondary: string,
      cAccent: string
    ) => {
      const variant = Math.abs(seed) % 4;
      const heightVar = 0.85 + ((Math.abs(seed * 13) % 7) / 6) * 0.35;
      const treeH = 118 * scale * heightVar;

      ctx.save();
      ctx.globalAlpha = alpha * (ecoMode ? 0.5 : 0.86);

      if (variant === 0) {
        const lean = side * 14 * scale;
        const topX = x + lean;
        const topY = groundY - treeH * 0.85;

        ctx.strokeStyle = cSecondary;
        ctx.lineWidth = Math.max(1.5, 4 * scale);
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + lean * 0.35, groundY - treeH * 0.45, topX, topY);
        ctx.stroke();

        ctx.strokeStyle = cPrimary;
        ctx.lineWidth = Math.max(1.1, 2 * scale);
        const frondAngles = [-2.6, -1.95, -1.2, -0.5, 0.15];
        frondAngles.forEach((ang, idx) => {
          const len = (28 + (idx % 2) * 8) * scale;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.quadraticCurveTo(
            topX + Math.cos(ang) * len * 0.55,
            topY + Math.sin(ang) * len * 0.55 - 8 * scale,
            topX + Math.cos(ang) * len,
            topY + Math.sin(ang) * len + 10 * scale
          );
          ctx.stroke();
        });
      } else if (variant === 1) {
        const topX = x + side * 3 * scale;
        ctx.strokeStyle = cSecondary;
        ctx.lineWidth = Math.max(1.2, 3 * scale);
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(topX, groundY - treeH * 0.35);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(topX, groundY - treeH);
        ctx.bezierCurveTo(
          topX - 18 * scale,
          groundY - treeH * 0.65,
          topX - 15 * scale,
          groundY - treeH * 0.25,
          topX,
          groundY - treeH * 0.22
        );
        ctx.bezierCurveTo(
          topX + 15 * scale,
          groundY - treeH * 0.25,
          topX + 18 * scale,
          groundY - treeH * 0.65,
          topX,
          groundY - treeH
        );
        ctx.fillStyle = '#050b29';
        ctx.fill();
        ctx.strokeStyle = cAccent;
        ctx.lineWidth = Math.max(1, 1.7 * scale);
        ctx.stroke();
      } else if (variant === 2) {
        const forkY = groundY - treeH * 0.48;
        ctx.strokeStyle = cSecondary;
        ctx.lineWidth = Math.max(1.4, 3.6 * scale);
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x + side * 4 * scale, forkY);
        ctx.lineTo(x - 14 * scale, forkY - treeH * 0.22);
        ctx.moveTo(x + side * 4 * scale, forkY);
        ctx.lineTo(x + 16 * scale, forkY - treeH * 0.18);
        ctx.stroke();

        const puffs = [
          { dx: -14 * scale, dy: forkY - treeH * 0.26, rx: 20 * scale, ry: 12 * scale },
          { dx: 15 * scale, dy: forkY - treeH * 0.22, rx: 18 * scale, ry: 11 * scale },
          { dx: 2 * scale, dy: forkY - treeH * 0.34, rx: 24 * scale, ry: 14 * scale },
        ];
        puffs.forEach((p, idx) => {
          ctx.beginPath();
          ctx.ellipse(x + p.dx, p.dy, Math.max(2, p.rx), Math.max(2, p.ry), 0, 0, Math.PI * 2);
          ctx.fillStyle = '#050b29';
          ctx.fill();
          ctx.strokeStyle = idx === 2 ? cPrimary : cAccent;
          ctx.lineWidth = Math.max(1, 1.5 * scale);
          ctx.stroke();
        });
      } else {
        const trunkTopY = groundY - treeH * 0.72;
        ctx.strokeStyle = cSecondary;
        ctx.lineWidth = Math.max(1.3, 3.4 * scale);
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x - side * 5 * scale, trunkTopY);
        ctx.stroke();

        const pads = [
          { dx: -side * 12 * scale, dy: groundY - treeH * 0.56, r: 16 * scale, color: cAccent },
          { dx: side * 8 * scale, dy: groundY - treeH * 0.76, r: 21 * scale, color: cPrimary },
        ];
        pads.forEach((pad) => {
          ctx.beginPath();
          ctx.ellipse(x + pad.dx, pad.dy, Math.max(2, pad.r * 1.15), Math.max(2, pad.r * 0.7), 0, 0, Math.PI * 2);
          ctx.fillStyle = '#050b29';
          ctx.fill();
          ctx.strokeStyle = pad.color;
          ctx.lineWidth = Math.max(1, 1.6 * scale);
          ctx.stroke();
        });
      }

      ctx.restore();
    };

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const w = logicalW;
      const h = logicalH;
      const horizonY = h * 0.54;
      const vanishX = w * 0.5;
      const groundH = h - horizonY;
      const zHorizon = 24;
      const roadHalfBottom = w * 0.36;
      const roadHalfTop = roadHalfBottom / zHorizon;

      ctx.clearRect(0, 0, w, h);

      // Low mountain silhouette sitting on the highway horizon
      ctx.fillStyle = '#050a24';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.1, horizonY - 26);
      ctx.lineTo(w * 0.22, horizonY - 8);
      ctx.lineTo(w * 0.35, horizonY - 34);
      ctx.lineTo(w * 0.45, horizonY - 11);
      ctx.lineTo(w * 0.56, horizonY - 12);
      ctx.lineTo(w * 0.68, horizonY - 32);
      ctx.lineTo(w * 0.82, horizonY - 10);
      ctx.lineTo(w * 0.93, horizonY - 28);
      ctx.lineTo(w, horizonY - 6);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();

      // Ground dark gradient
      const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      groundGrad.addColorStop(0, '#070e33');
      groundGrad.addColorStop(0.4, '#040822');
      groundGrad.addColorStop(1, '#020413');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, horizonY, w, groundH);

      // True 1/z perspective roadside ground lines locked to object z-motion
      ctx.strokeStyle = c.secondaryHex;
      ctx.lineWidth = 1;
      const baseGridZ = Math.floor(flyZ);
      for (let i = 0; i <= zHorizon; i++) {
        const zDist = (baseGridZ + i + 1) - flyZ;
        if (zDist < 1.0) continue;
        const persp = 1.0 / zDist;
        const y = horizonY + groundH * persp;
        ctx.globalAlpha = Math.min(0.24, persp * 0.38 * (ecoMode ? 0.45 : 1));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Dark glossy asphalt highway trapezoid
      ctx.beginPath();
      ctx.moveTo(vanishX - roadHalfTop, horizonY);
      ctx.lineTo(vanishX + roadHalfTop, horizonY);
      ctx.lineTo(vanishX + roadHalfBottom, h);
      ctx.lineTo(vanishX - roadHalfBottom, h);
      ctx.closePath();
      const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      roadGrad.addColorStop(0, '#09113a');
      roadGrad.addColorStop(1, '#03061a');
      ctx.fillStyle = roadGrad;
      ctx.fill();

      // Subtle center reflection sheen on asphalt
      const sheenGrad = ctx.createLinearGradient(
        vanishX - roadHalfBottom * 0.45,
        h,
        vanishX + roadHalfBottom * 0.45,
        h
      );
      sheenGrad.addColorStop(0, 'transparent');
      sheenGrad.addColorStop(0.5, `${c.primaryHex}24`);
      sheenGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = sheenGrad;
      ctx.fill();

      // Glowing outer neon road shoulders (fast additive double-pass without software shadowBlur)
      ctx.save();
      ctx.strokeStyle = c.primaryHex;
      ctx.beginPath();
      ctx.moveTo(vanishX - roadHalfTop, horizonY);
      ctx.lineTo(vanishX - roadHalfBottom, h);
      ctx.moveTo(vanishX + roadHalfTop, horizonY);
      ctx.lineTo(vanishX + roadHalfBottom, h);
      if (!ecoMode) {
        ctx.lineWidth = 8;
        ctx.globalAlpha = 0.22;
        ctx.stroke();
      }
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = ecoMode ? 0.55 : 0.92;
      ctx.stroke();

      // Inner secondary shoulder guide lines
      ctx.strokeStyle = c.accentHex;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = ecoMode ? 0.3 : 0.58;
      ctx.beginPath();
      ctx.moveTo(vanishX - roadHalfTop * 0.82, horizonY);
      ctx.lineTo(vanishX - roadHalfBottom * 0.82, h);
      ctx.moveTo(vanishX + roadHalfTop * 0.82, horizonY);
      ctx.lineTo(vanishX + roadHalfBottom * 0.82, h);
      ctx.stroke();
      ctx.restore();

      // True 3D perspective center dashes traveling smoothly past bottom edge
      for (let i = zHorizon; i >= 0; i--) {
        const zCenter = (baseGridZ + i + 1) - flyZ;
        if (zCenter % 1 < 0 && zCenter <= 0.2) continue;
        const worldDashIdx = baseGridZ + i + 1;
        if (worldDashIdx % 2 !== 0) continue;

        const zNear = Math.max(0.45, zCenter - 0.55);
        const zFar = Math.min(zHorizon, zCenter + 0.55);
        if (zFar <= 0.55 || zNear >= zHorizon) continue;

        const pNear = 1.0 / zNear;
        const pFar = 1.0 / zFar;
        const y1 = horizonY + groundH * pFar;
        const y2 = horizonY + groundH * pNear;
        const w1 = Math.max(1.5, 11 * pFar);
        const w2 = Math.max(2, 11 * pNear);

        ctx.fillStyle = c.accentHex;
        ctx.globalAlpha = Math.min(0.95, (0.2 + pNear * 0.85) * (ecoMode ? 0.5 : 1));
        ctx.beginPath();
        ctx.moveTo(vanishX - w1, y1);
        ctx.lineTo(vanishX + w1, y1);
        ctx.lineTo(vanishX + w2, y2);
        ctx.lineTo(vanishX - w2, y2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glowing neon horizon line
      const hGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
      hGrad.addColorStop(0, 'transparent');
      hGrad.addColorStop(0.25, c.accentHex);
      hGrad.addColorStop(0.5, c.primaryHex);
      hGrad.addColorStop(0.75, c.accentHex);
      hGrad.addColorStop(1, 'transparent');
      ctx.strokeStyle = hGrad;
      ctx.globalAlpha = ecoMode ? 0.45 : 0.88;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const baseRow = Math.floor(flyZ);
      for (let i = totalDepth - 1; i >= -2; i--) {
        const worldZ = baseRow + i + 1;
        const zDist = worldZ - flyZ;
        if (zDist < 0.22 || zDist > totalDepth) continue;

        const persp = 1.0 / zDist;
        const groundY = horizonY + groundH * persp;
        const scale = persp * 1.18;
        const alpha = Math.min(1, Math.pow(Math.min(1, persp * 2.6), 0.72));

        if (worldZ % 11 === 2 || worldZ % 11 === 7) {
          const treeSide: -1 | 1 = worldZ % 2 === 0 ? -1 : 1;
          const lateralMult = 1.44 + ((Math.abs(worldZ * 7) % 5) * 0.11);
          const treeX = vanishX + treeSide * roadHalfBottom * lateralMult * persp;
          if (treeX > -220 && treeX < w + 220) {
            drawVariedTree(treeX, groundY, scale, alpha, treeSide, worldZ, c.primaryHex, c.secondaryHex, c.accentHex);
          }
        }

        if (worldZ % 4 === 0) {
          const lampWorldX = roadHalfBottom * 1.12;
          const leftX = vanishX - lampWorldX * persp;
          const rightX = vanishX + lampWorldX * persp;
          if (leftX > -160) drawStreetLamp(leftX, groundY, scale, alpha, -1, c.accentHex);
          if (rightX < w + 160) drawStreetLamp(rightX, groundY, scale, alpha, 1, c.accentHex);
        }
      }

      if (!ecoMode) {
        flyZ += 0.068 * Math.min(3, dt * 60);
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const FirefliesCanvas: React.FC<{
  primaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, primaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const fireflies = Array.from({ length: 48 }).map((_, idx) => ({
      bx: ((idx * 0.6180339 + 0.13) % 0.94) + 0.03,
      by: 0.2 + ((idx * 0.381966 + 0.09) % 0.74),
      phaseX: idx * 1.7,
      phaseY: idx * 2.3,
      speedX: 0.18 + (idx % 5) * 0.05,
      speedY: 0.15 + (idx % 4) * 0.05,
      ampX: 0.018 + (idx % 4) * 0.009,
      ampY: 0.016 + (idx % 3) * 0.01,
      blinkSpeed: 0.58 + (idx % 7) * 0.14,
      blinkPhase: idx * 0.95,
      radius: 2.0 + (idx % 4) * 0.85,
      role: (idx % 5 === 0 ? 'accent' : idx % 7 === 0 ? 'primary' : idx % 2 === 0 ? 'gold' : 'lime') as
        | 'accent'
        | 'primary'
        | 'gold'
        | 'lime',
    }));

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const w = logicalW;
      const h = logicalH;
      ctx.clearRect(0, 0, w, h);

      // Soft nocturnal forest mist at bottom meadow
      const mistGrad = ctx.createLinearGradient(0, h * 0.7, 0, h);
      mistGrad.addColorStop(0, 'rgba(3, 7, 28, 0)');
      mistGrad.addColorStop(0.55, 'rgba(8, 22, 54, 0.45)');
      mistGrad.addColorStop(1, 'rgba(2, 6, 22, 0.92)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, h * 0.7, w, h * 0.3);

      // Subtle dark woodland meadow ridge along bottom 14%
      ctx.fillStyle = '#040a21';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.88);
      for (let x = 0; x <= w; x += 36) {
        const y =
          h * 0.88 -
          Math.sin(x * 0.007) * 14 -
          Math.cos(x * 0.019) * 8 -
          Math.sin(x * 0.043) * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Balanced gentle fireflies
      fireflies.forEach((f) => {
        const color =
          f.role === 'accent'
            ? c.accentHex
            : f.role === 'primary'
            ? c.primaryHex
            : f.role === 'gold'
            ? '#fde047'
            : '#bef264';

        const cx = (f.bx + Math.sin(t * f.speedX + f.phaseX) * f.ampX) * w;
        const cy = (f.by + Math.cos(t * f.speedY + f.phaseY) * f.ampY) * h;
        const rawGlow = ecoMode
          ? 0.52
          : 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * f.blinkSpeed + f.blinkPhase), 2.2);

        const dxCenter = Math.abs(f.bx - 0.5);
        const dyCenter = Math.abs(f.by - 0.46);
        const inCenterZone = dxCenter < 0.25 && dyCenter < 0.19;
        const zoneScale = inCenterZone ? 0.5 : 1;

        const glowR = f.radius * (4.1 + rawGlow * 2.5);
        const grad = ctx.createRadialGradient(cx, cy, 0.6, cx, cy, glowR);
        grad.addColorStop(0, color);
        grad.addColorStop(0.32, `${color}88`);
        grad.addColorStop(0.7, `${color}22`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.globalAlpha = (ecoMode ? 0.25 : 0.51) * rawGlow * zoneScale;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = (ecoMode ? 0.33 : 0.64) * rawGlow * zoneScale;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, f.radius * 0.64, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = (ecoMode ? 0.21 : 0.43) * rawGlow * zoneScale;
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(cx, cy, f.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!ecoMode) {
        t += 0.018 * Math.min(3, dt * 60);
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

type FluidToneKey =
  | 'deepPrimary'
  | 'deepSecondary'
  | 'deepAccent'
  | 'richShadow'
  | 'deepVioletPocket'
  | 'vibrantWarm'
  | 'primary'
  | 'secondary'
  | 'accent';

const FluidColorMeshCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = Math.max(360, Math.round((parent.clientWidth || 1280) / 3));
      canvas.height = Math.max(200, Math.round((parent.clientHeight || 720) / 3));
    };
    resize();
    window.addEventListener('resize', resize);

    const clouds: Array<{
      bx: number;
      by: number;
      r: number;
      sx: number;
      sy: number;
      sr: number;
      p: number;
      cA: FluidToneKey;
      cB: FluidToneKey;
      sc: number;
      alpha: number;
    }> = [
      { bx: 0.22, by: 0.3, r: 0.64, sx: 0.92, sy: 0.78, sr: 0.75, p: 0.4, cA: 'deepPrimary', cB: 'deepSecondary', sc: 0.85, alpha: 0.94 },
      { bx: 0.78, by: 0.7, r: 0.66, sx: 0.84, sy: 0.96, sr: 0.82, p: 2.1, cA: 'deepAccent', cB: 'richShadow', sc: 0.92, alpha: 0.92 },
      { bx: 0.16, by: 0.74, r: 0.54, sx: 1.08, sy: 0.88, sr: 0.94, p: 1.3, cA: 'primary', cB: 'vibrantWarm', sc: 1.05, alpha: 0.78 },
      { bx: 0.82, by: 0.24, r: 0.55, sx: 0.98, sy: 1.12, sr: 0.88, p: 3.4, cA: 'accent', cB: 'secondary', sc: 1.12, alpha: 0.76 },
      { bx: 0.48, by: 0.22, r: 0.52, sx: 1.04, sy: 1.16, sr: 0.9, p: 5.5, cA: 'richShadow', cB: 'deepVioletPocket', sc: 0.88, alpha: 0.84 },
      { bx: 0.54, by: 0.56, r: 0.48, sx: 1.18, sy: 0.92, sr: 1.02, p: 4.8, cA: 'secondary', cB: 'primary', sc: 0.96, alpha: 0.72 },
      { bx: 0.72, by: 0.8, r: 0.54, sx: 0.95, sy: 1.06, sr: 0.86, p: 0.9, cA: 'deepSecondary', cB: 'deepAccent', sc: 1.08, alpha: 0.86 },
      { bx: 0.28, by: 0.48, r: 0.44, sx: 1.12, sy: 0.94, sr: 0.96, p: 2.8, cA: 'deepPrimary', cB: 'richShadow', sc: 1.02, alpha: 0.74 },
    ];

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const tones: Record<FluidToneKey, [number, number, number]> = {
        primary: c.primaryRgb,
        secondary: c.secondaryRgb,
        accent: c.accentRgb,
        deepPrimary: mixRgb(c.primaryRgb, c.skyHorizonRgb, 0.56),
        deepSecondary: mixRgb(c.secondaryRgb, c.skyMidRgb, 0.6),
        deepAccent: mixRgb(c.accentRgb, c.skyTopRgb, 0.54),
        richShadow: mixRgb(c.skyTopRgb, c.skyMidRgb, 0.3),
        deepVioletPocket: mixRgb(c.skyHorizonRgb, c.skyTopRgb, 0.42),
        vibrantWarm: mixRgb(c.primaryRgb, c.secondaryRgb, 0.35),
      };

      const w = canvas.width;
      const h = canvas.height;
      const maxDim = Math.max(w, h);

      const angle = t * 0.42;
      const gx = w * 0.5 + Math.cos(angle) * w * 0.55;
      const gy = h * 0.5 + Math.sin(angle) * h * 0.55;
      const baseGrad = ctx.createLinearGradient(w - gx, h - gy, gx, gy);
      const shiftA = 0.5 + 0.5 * Math.sin(t * 0.9);
      const shiftB = 0.5 + 0.5 * Math.cos(t * 0.78);

      baseGrad.addColorStop(0, lerpRgbCss(tones.deepPrimary, tones.deepAccent, shiftA, 1));
      baseGrad.addColorStop(0.5, lerpRgbCss(tones.deepSecondary, c.skyHorizonRgb, shiftB, 1));
      baseGrad.addColorStop(1, lerpRgbCss(tones.richShadow, tones.deepPrimary, shiftA, 1));

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      clouds.forEach((b) => {
        const cx = (b.bx + Math.sin(t * b.sx + b.p) * 0.28) * w;
        const cy = (b.by + Math.cos(t * b.sy + b.p * 1.3) * 0.26) * h;
        const radius = maxDim * b.r * (0.82 + 0.22 * Math.sin(t * b.sr + b.p));
        const mix = 0.5 + 0.5 * Math.sin(t * b.sc + b.p * 1.6);
        const colA = tones[b.cA];
        const colB = tones[b.cB];

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        const coreAlpha = (ecoMode ? 0.65 : 1) * b.alpha;
        grad.addColorStop(0, lerpRgbCss(colA, colB, mix, coreAlpha));
        grad.addColorStop(0.48, lerpRgbCss(colA, colB, mix, coreAlpha * 0.56));
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!ecoMode) {
        t += dt * 0.45;
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    rafId = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)] blur-[20px] contrast-[1.06] saturate-[1.35]"
    />
  );
};

type ColorRole = 'primary' | 'secondary' | 'accent';

const PrismRaysCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const beams: Array<{
      ox: number;
      oy: number;
      baseAngle: number;
      sway: number;
      speed: number;
      width: number;
      roleA: ColorRole;
      roleB: ColorRole;
      alpha: number;
      phase: number;
    }> = [
      { ox: 0.14, oy: -0.18, baseAngle: 0.96, sway: 0.08, speed: 0.28, width: 170, roleA: 'primary', roleB: 'accent', alpha: 0.15, phase: 0.2 },
      { ox: 0.28, oy: -0.22, baseAngle: 1.06, sway: 0.07, speed: 0.22, width: 220, roleA: 'accent', roleB: 'secondary', alpha: 0.13, phase: 1.4 },
      { ox: 0.44, oy: -0.2, baseAngle: 1.18, sway: 0.09, speed: 0.31, width: 150, roleA: 'secondary', roleB: 'primary', alpha: 0.12, phase: 2.6 },
      { ox: 0.78, oy: -0.18, baseAngle: 2.12, sway: 0.08, speed: 0.24, width: 195, roleA: 'accent', roleB: 'primary', alpha: 0.14, phase: 3.9 },
      { ox: 0.9, oy: -0.16, baseAngle: 2.24, sway: 0.07, speed: 0.27, width: 155, roleA: 'primary', roleB: 'secondary', alpha: 0.12, phase: 5.1 },
      { ox: 0.58, oy: -0.24, baseAngle: 1.48, sway: 0.06, speed: 0.19, width: 240, roleA: 'secondary', roleB: 'accent', alpha: 0.1, phase: 0.9 },
    ];

    const facets = Array.from({ length: 24 }).map((_, idx) => ({
      bx: ((idx * 0.6180339 + 0.08) % 0.92) + 0.04,
      by: ((idx * 0.381966 + 0.12) % 0.84) + 0.08,
      sides: idx % 3 === 0 ? 4 : idx % 3 === 1 ? 6 : 3,
      size: 16 + (idx % 5) * 11,
      rot: (idx * 0.7) % (Math.PI * 2),
      rotSpeed: (idx % 2 === 0 ? 1 : -1) * (0.12 + (idx % 4) * 0.05),
      driftX: 0.015 + (idx % 3) * 0.008,
      driftY: 0.018 + (idx % 4) * 0.007,
      phase: idx * 1.15,
      role: (idx % 3 === 0 ? 'primary' : idx % 3 === 1 ? 'accent' : 'secondary') as ColorRole,
      alpha: 0.14 + (idx % 4) * 0.045,
    }));

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);
      const resolveHex = (role: ColorRole) =>
        role === 'primary' ? c.primaryHex : role === 'secondary' ? c.secondaryHex : c.accentHex;

      const w = logicalW;
      const h = logicalH;
      const reach = Math.hypot(w, h) * 1.45;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      beams.forEach((b) => {
        const angle = b.baseAngle + Math.sin(t * b.speed + b.phase) * b.sway;
        const breathe = 0.72 + 0.28 * Math.sin(t * (b.speed * 1.6) + b.phase * 1.3);
        const startX = b.ox * w;
        const startY = b.oy * h;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const nx = -dy;
        const ny = dx;

        const halfWStart = b.width * 0.22;
        const halfWEnd = b.width * 1.35;
        const endX = startX + dx * reach;
        const endY = startY + dy * reach;

        const beamGrad = ctx.createLinearGradient(
          startX + nx * halfWEnd * 0.55,
          startY + ny * halfWEnd * 0.55,
          startX - nx * halfWEnd * 0.55,
          startY - ny * halfWEnd * 0.55
        );
        beamGrad.addColorStop(0, 'rgba(0,0,0,0)');
        beamGrad.addColorStop(0.24, resolveHex(b.roleA));
        beamGrad.addColorStop(0.5, '#e0f2fe');
        beamGrad.addColorStop(0.76, resolveHex(b.roleB));
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.globalAlpha = (ecoMode ? 0.45 : 1) * b.alpha * breathe;
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(startX + nx * halfWStart, startY + ny * halfWStart);
        ctx.lineTo(endX + nx * halfWEnd, endY + ny * halfWEnd);
        ctx.lineTo(endX - nx * halfWEnd, endY - ny * halfWEnd);
        ctx.lineTo(startX - nx * halfWStart, startY - ny * halfWStart);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
      ctx.globalAlpha = 1;

      facets.forEach((f) => {
        const fColor = resolveHex(f.role);
        const cx = (f.bx + Math.sin(t * 0.26 + f.phase) * f.driftX) * w;
        const cy = (f.by + Math.cos(t * 0.22 + f.phase * 1.2) * f.driftY) * h;
        const angle = f.rot + t * f.rotSpeed;
        const shimmer = 0.65 + 0.35 * Math.sin(t * 0.8 + f.phase);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        ctx.beginPath();
        for (let i = 0; i < f.sides; i++) {
          const a = (i / f.sides) * Math.PI * 2;
          const px = Math.cos(a) * f.size;
          const py = Math.sin(a) * f.size * (f.sides === 4 ? 1.32 : 1);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const facetGrad = ctx.createLinearGradient(-f.size, -f.size, f.size, f.size);
        facetGrad.addColorStop(0, `${fColor}44`);
        facetGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
        facetGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.globalAlpha = (ecoMode ? 0.45 : 1) * f.alpha * shimmer;
        ctx.fillStyle = facetGrad;
        ctx.fill();

        ctx.strokeStyle = fColor;
        ctx.globalAlpha = (ecoMode ? 0.35 : 0.65) * f.alpha * shimmer;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -f.size * (f.sides === 4 ? 1.32 : 1));
        ctx.lineTo(0, f.size * (f.sides === 4 ? 1.32 : 1));
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.restore();
      });

      if (!ecoMode) {
        t += dt;
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    rafId = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const QuietAbyssCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const patches: Array<{
      bx: number;
      by: number;
      r: number;
      dark: boolean;
      role: ColorRole | 'darkA' | 'darkB';
      sx: number;
      sy: number;
      sr: number;
      sa: number;
      p: number;
      baseA: number;
    }> = [
      { bx: 0.28, by: 0.34, r: 0.34, dark: false, role: 'primary', sx: 0.11, sy: 0.08, sr: 0.14, sa: 0.17, p: 0.4, baseA: 0.14 },
      { bx: 0.72, by: 0.62, r: 0.38, dark: false, role: 'accent', sx: 0.09, sy: 0.12, sr: 0.11, sa: 0.15, p: 2.1, baseA: 0.12 },
      { bx: 0.5, by: 0.48, r: 0.42, dark: false, role: 'secondary', sx: 0.07, sy: 0.09, sr: 0.13, sa: 0.12, p: 4.3, baseA: 0.11 },
      { bx: 0.22, by: 0.68, r: 0.36, dark: true, role: 'darkA', sx: 0.1, sy: 0.07, sr: 0.15, sa: 0.16, p: 1.5, baseA: 0.42 },
      { bx: 0.76, by: 0.28, r: 0.34, dark: true, role: 'darkB', sx: 0.08, sy: 0.11, sr: 0.12, sa: 0.14, p: 3.6, baseA: 0.38 },
      { bx: 0.52, by: 0.2, r: 0.28, dark: false, role: 'accent', sx: 0.12, sy: 0.09, sr: 0.16, sa: 0.19, p: 5.2, baseA: 0.09 },
    ];

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && rafId !== 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const w = logicalW;
      const h = logicalH;
      const minDim = Math.max(w, h);
      ctx.clearRect(0, 0, w, h);

      patches.forEach((pt) => {
        const ptColor =
          pt.role === 'primary'
            ? c.primaryHex
            : pt.role === 'secondary'
            ? c.secondaryHex
            : pt.role === 'accent'
            ? c.accentHex
            : pt.role === 'darkA'
            ? '#01030e'
            : '#010310';

        const cx = (pt.bx + Math.sin(t * pt.sx + pt.p) * 0.09) * w;
        const cy = (pt.by + Math.cos(t * pt.sy + pt.p * 1.3) * 0.08) * h;
        const radiusScale = 0.84 + 0.24 * Math.sin(t * pt.sr + pt.p * 0.7);
        const radius = minDim * pt.r * radiusScale;
        const alphaWave = 0.62 + 0.38 * Math.sin(t * pt.sa + pt.p * 1.9);

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, ptColor);
        grad.addColorStop(0.55, pt.dark ? 'rgba(1, 3, 14, 0.4)' : `${ptColor}33`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.save();
        ctx.globalAlpha = pt.baseA * alphaWave * (ecoMode ? 0.5 : 1);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!ecoMode) {
        t += 0.015 * Math.min(3, dt * 60);
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const MeshRibbonCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    const rgbCoral: [number, number, number] = [255, 138, 92];
    const rgbCyan: [number, number, number] = [56, 214, 255];
    const rgbMagenta: [number, number, number] = [236, 72, 185];

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const strandColors: Array<[number, number, number]> = [
        rgbCyan,
        c.accentRgb,
        c.secondaryRgb,
        rgbMagenta,
        c.primaryRgb,
        rgbCoral,
      ];

      const w = logicalW;
      const h = logicalH;

      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, lerpRgbCss(c.skyTopRgb, [4, 9, 32], 0.5, 1));
      bgGrad.addColorStop(0.55, lerpRgbCss(c.skyMidRgb, [8, 17, 56], 0.45, 1));
      bgGrad.addColorStop(1, lerpRgbCss(c.skyHorizonRgb, c.skyTopRgb, 0.5, 1));
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const glowCenters = [
        { x: 0.24 + Math.sin(t * 0.35) * 0.1, y: 0.36 + Math.cos(t * 0.28) * 0.08, c: c.primaryRgb, r: 0.48 },
        { x: 0.76 + Math.cos(t * 0.3) * 0.1, y: 0.54 + Math.sin(t * 0.34) * 0.09, c: c.accentRgb, r: 0.52 },
      ];
      glowCenters.forEach((g) => {
        const rg = ctx.createRadialGradient(g.x * w, g.y * h, 0, g.x * w, g.y * h, Math.max(w, h) * g.r);
        rg.addColorStop(0, lerpRgbCss(g.c, c.secondaryRgb, 0.35, ecoMode ? 0.1 : 0.22));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(g.x * w, g.y * h, Math.max(w, h) * g.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const band1Count = 24;
      const xStep = 14;
      for (let s = 0; s < band1Count; s++) {
        const ratio = s / (band1Count - 1);
        const colorFloat = (ratio * (strandColors.length - 1) + t * 0.22) % (strandColors.length - 1);
        const idx0 = Math.floor(colorFloat);
        const frac = colorFloat - idx0;
        const c1 = strandColors[idx0];
        const c2 = strandColors[(idx0 + 1) % strandColors.length];
        const c3 = strandColors[(idx0 + 2) % strandColors.length];

        const lineGrad = ctx.createLinearGradient(0, h * 0.2, w, h * 0.8);
        const alpha = (ecoMode ? 0.22 : 0.42) * (0.52 + Math.sin(ratio * Math.PI) * 0.68);
        lineGrad.addColorStop(0, lerpRgbCss(c1, c2, frac, alpha));
        lineGrad.addColorStop(0.5, lerpRgbCss(c2, c3, frac, alpha * 1.15));
        lineGrad.addColorStop(1, lerpRgbCss(c3, c1, frac, alpha));

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = s === Math.floor(band1Count * 0.5) ? 1.8 : 1.05;
        ctx.beginPath();

        for (let x = 0; x <= w; x += xStep) {
          const nx = x / w;
          const phaseShift = ratio * 2.15;
          const arch = Math.sin(nx * Math.PI * 1.45 - t * 0.62 + phaseShift) * (88 + ratio * 46);
          const curl = Math.cos(nx * Math.PI * 3.1 + t * 0.84 - ratio * 2.8) * (32 + Math.sin(t * 0.5 + nx * 4) * 16);
          const ribbonSpread = (ratio - 0.5) * (95 + Math.sin(nx * 5.2 + t * 0.7) * 58);
          const baseDiagonal = h * (0.64 - nx * 0.24);
          const y = baseDiagonal + arch + curl + ribbonSpread;

          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        if (!ecoMode && s % 3 === 1) {
          ctx.fillStyle = lerpRgbCss(c2, [255, 255, 255], 0.45, 0.52);
          for (let x = 10; x <= w; x += 22) {
            const nx = x / w;
            const phaseShift = ratio * 2.15;
            const arch = Math.sin(nx * Math.PI * 1.45 - t * 0.62 + phaseShift) * (88 + ratio * 46);
            const curl = Math.cos(nx * Math.PI * 3.1 + t * 0.84 - ratio * 2.8) * (32 + Math.sin(t * 0.5 + nx * 4) * 16);
            const ribbonSpread = (ratio - 0.5) * (95 + Math.sin(nx * 5.2 + t * 0.7) * 58);
            const baseDiagonal = h * (0.64 - nx * 0.24);
            const y = baseDiagonal + arch + curl + ribbonSpread;
            const dotR = 1.05 + 0.65 * Math.sin(nx * 10 - t * 2 + s);
            if (dotR > 0.7) {
              ctx.beginPath();
              ctx.arc(x, y, dotR, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      const band2Count = 18;
      for (let s = 0; s < band2Count; s++) {
        const ratio = s / (band2Count - 1);
        const c1 = strandColors[(s + 2) % strandColors.length];
        const c2 = strandColors[(s + 4) % strandColors.length];
        const lineGrad = ctx.createLinearGradient(w, h * 0.15, 0, h * 0.85);
        const alpha = (ecoMode ? 0.18 : 0.34) * (0.45 + Math.sin(ratio * Math.PI) * 0.65);
        lineGrad.addColorStop(0, lerpRgbCss(c1, c2, 0.35, alpha));
        lineGrad.addColorStop(0.5, lerpRgbCss(c2, rgbCyan, 0.5, alpha * 1.1));
        lineGrad.addColorStop(1, lerpRgbCss(c1, rgbCoral, 0.45, alpha));

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1.0;
        ctx.beginPath();

        for (let x = 0; x <= w; x += xStep) {
          const nx = x / w;
          const phaseShift = ratio * 2.5;
          const arch = Math.cos(nx * Math.PI * 1.7 + t * 0.54 - phaseShift) * (76 + ratio * 38);
          const curl = Math.sin(nx * Math.PI * 2.9 - t * 0.72 + ratio * 3.1) * 28;
          const ribbonSpread = (ratio - 0.5) * (84 + Math.cos(nx * 4.4 - t * 0.6) * 44);
          const baseDiagonal = h * (0.34 + nx * 0.34);
          const y = baseDiagonal + arch + curl + ribbonSpread;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();

      if (!ecoMode) {
        t += dt * 0.95;
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    rafId = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const BokehBubblesCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon, ecoMode }) => {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
  const repaintEcoRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;
    const bgCtx = bgCanvas.getContext('2d');
    const fgCtx = fgCanvas.getContext('2d');
    if (!bgCtx || !fgCtx) return;

    const resize = () => {
      const parent = bgCanvas.parentElement;
      if (!parent) return;
      const pw = parent.clientWidth || 1280;
      const ph = parent.clientHeight || 720;
      bgCanvas.width = Math.max(400, Math.round(pw / 3));
      bgCanvas.height = Math.max(225, Math.round(ph / 3));
      const fgScale = IS_HANDHELD_X55 ? 0.55 : 0.75;
      fgCanvas.width = Math.max(480, Math.round(pw * fgScale));
      fgCanvas.height = Math.max(270, Math.round(ph * fgScale));
    };
    resize();
    window.addEventListener('resize', resize);

    // Subtle distant background orbs (rendered on blurred bgCanvas for depth of field)
    const bgOrbs = Array.from({ length: 4 }).map((_, idx) => ({
      x: (idx * 0.6180339 + 0.14) % 1,
      y: (idx * 0.381966 + 0.22) % 1,
      vx: (idx % 2 === 0 ? 1 : -1) * (0.008 + (idx % 3) * 0.003),
      vy: -(0.009 + (idx % 4) * 0.003),
      rNorm: 0.1 + (idx % 3) * 0.03,
      idxA: idx % 6,
      idxB: (idx + 2) % 6,
      phase: idx * 1.4,
      alpha: 0.16,
    }));

    // Foreground & mid-plane optical bokeh bubbles (rendered at full native resolution with clear feathered edges)
    const bubbles = Array.from({ length: 28 }).map((_, idx) => {
      const tier = idx % 5 === 0 ? 'large' : idx % 2 === 0 ? 'medium' : 'small';
      const radiusNorm =
        tier === 'large'
          ? 0.072 + (idx % 4) * 0.02
          : tier === 'medium'
          ? 0.036 + (idx % 5) * 0.011
          : 0.014 + (idx % 4) * 0.006;

      return {
        x: (idx * 0.6180339 + 0.07) % 1,
        y: (idx * 0.381966 + 0.11) % 1,
        vx: (idx % 2 === 0 ? 1 : -1) * (0.012 + (idx % 5) * 0.004),
        vy: -(0.014 + (idx % 6) * 0.0045),
        rNorm: radiusNorm,
        idxA: idx % 6,
        idxB: (idx + 2) % 6,
        phase: idx * 1.13,
        pulseSpeed: 0.55 + (idx % 4) * 0.18,
        alpha: tier === 'large' ? 0.32 : tier === 'medium' ? 0.42 : 0.54,
        tier,
      };
    });

    const sparkles = Array.from({ length: 48 }).map((_, idx) => ({
      x: (idx * 0.754877 + 0.19) % 1,
      y: (idx * 0.56984 + 0.05) % 1,
      r: 1.0 + (idx % 3) * 0.65,
      phase: idx * 0.9,
      speed: 0.8 + (idx % 5) * 0.25,
    }));

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const draw = (now = performance.now()) => {
      if (!ecoMode && HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const c = stepColors.current(dt, ecoMode);

      const deepA = mixRgb(c.primaryRgb, c.skyHorizonRgb, 0.52);
      const deepB = mixRgb(c.secondaryRgb, c.skyMidRgb, 0.54);
      const deepC = mixRgb(c.accentRgb, c.skyTopRgb, 0.48);

      const bubblePalette: Array<[number, number, number]> = [
        c.accentRgb,
        c.primaryRgb,
        c.secondaryRgb,
        [56, 224, 240],
        [168, 130, 255],
        [255, 132, 184],
      ];

      // 1. Blurred deep ambient gradient & background depth orbs
      const bw = bgCanvas.width;
      const bh = bgCanvas.height;
      const bMin = Math.min(bw, bh);

      const shiftX = Math.sin(t * 0.36) * bw * 0.14;
      const shiftY = Math.cos(t * 0.28) * bh * 0.14;
      const bgGrad = bgCtx.createLinearGradient(0 + shiftX, 0 + shiftY, bw - shiftX, bh - shiftY);
      const mix1 = 0.5 + 0.5 * Math.sin(t * 0.45);
      const mix2 = 0.5 + 0.5 * Math.cos(t * 0.38);
      bgGrad.addColorStop(0, lerpRgbCss(deepA, deepC, mix1, 1));
      bgGrad.addColorStop(0.52, lerpRgbCss(deepB, c.skyMidRgb, mix2, 1));
      bgGrad.addColorStop(1, lerpRgbCss(c.skyTopRgb, deepA, mix1, 1));

      bgCtx.globalCompositeOperation = 'source-over';
      bgCtx.fillStyle = bgGrad;
      bgCtx.fillRect(0, 0, bw, bh);

      const blobs = [
        { x: 0.2 + Math.sin(t * 0.32) * 0.12, y: 0.72 + Math.cos(t * 0.25) * 0.1, col: c.accentRgb, r: 0.52 },
        { x: 0.82 + Math.cos(t * 0.29) * 0.1, y: 0.28 + Math.sin(t * 0.34) * 0.1, col: c.secondaryRgb, r: 0.54 },
      ];
      blobs.forEach((b) => {
        const rg = bgCtx.createRadialGradient(b.x * bw, b.y * bh, 0, b.x * bw, b.y * bh, Math.max(bw, bh) * b.r);
        rg.addColorStop(0, lerpRgbCss(b.col, c.primaryRgb, 0.35, ecoMode ? 0.18 : 0.32));
        rg.addColorStop(0.55, lerpRgbCss(b.col, deepB, 0.5, ecoMode ? 0.06 : 0.14));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        bgCtx.fillStyle = rg;
        bgCtx.beginPath();
        bgCtx.arc(b.x * bw, b.y * bh, Math.max(bw, bh) * b.r, 0, Math.PI * 2);
        bgCtx.fill();
      });

      bgCtx.save();
      bgCtx.globalCompositeOperation = 'screen';
      bgOrbs.forEach((o) => {
        if (!ecoMode) {
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          if (o.y < -0.25) o.y = 1.25;
          if (o.x < -0.25) o.x = 1.25;
          if (o.x > 1.25) o.x = -0.25;
        }
        const ox = o.x * bw;
        const oy = o.y * bh;
        const or = bMin * o.rNorm;
        const col = mixRgb(bubblePalette[o.idxA], bubblePalette[o.idxB], 0.5 + 0.5 * Math.sin(t * 0.35 + o.phase));
        const og = bgCtx.createRadialGradient(ox, oy, 0, ox, oy, or);
        og.addColorStop(0, lerpRgbCss(col, [255, 255, 255], 0.16, o.alpha * (ecoMode ? 0.5 : 1)));
        og.addColorStop(0.6, lerpRgbCss(col, deepB, 0.25, o.alpha * 0.45));
        og.addColorStop(1, 'rgba(0,0,0,0)');
        bgCtx.fillStyle = og;
        bgCtx.beginPath();
        bgCtx.arc(ox, oy, or, 0, Math.PI * 2);
        bgCtx.fill();
      });
      bgCtx.restore();

      // 2. Crisp Native-Res Optical Bokeh Bubbles (defined soft-feathered borders, clearly distinct circles) + Sparkles
      const fw = fgCanvas.width;
      const fh = fgCanvas.height;
      const fMin = Math.min(fw, fh);
      fgCtx.clearRect(0, 0, fw, fh);

      fgCtx.save();
      fgCtx.globalCompositeOperation = 'screen';
      bubbles.forEach((b) => {
        if (!ecoMode) {
          b.x += b.vx * dt + Math.sin(t * 0.7 + b.phase) * 0.004 * dt;
          b.y += b.vy * dt;
          if (b.y < -0.22) b.y = 1.22;
          if (b.x < -0.22) b.x = 1.22;
          if (b.x > 1.22) b.x = -0.22;
        }

        const cx = b.x * fw;
        const cy = b.y * fh;
        const r = fMin * b.rNorm * (0.94 + 0.08 * Math.sin(t * b.pulseSpeed + b.phase));
        const colorA = bubblePalette[b.idxA];
        const colorB = bubblePalette[b.idxB];
        const colorMix = 0.5 + 0.5 * Math.sin(t * 0.45 + b.phase);
        const coreColor = mixRgb(colorA, colorB, colorMix);
        const fade = (ecoMode ? 0.55 : 1) * b.alpha * (0.84 + 0.16 * Math.sin(t * b.pulseSpeed + b.phase));

        // Soft optical bokeh profile: luminous inner fill, gentle rim glow, ~1.2x softer edge falloff
        const grad = fgCtx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.04, cx, cy, r);
        grad.addColorStop(0, lerpRgbCss(coreColor, [255, 255, 255], 0.22, fade * 0.42));
        grad.addColorStop(0.56, lerpRgbCss(coreColor, colorB, 0.34, fade * 0.34));
        grad.addColorStop(0.78, lerpRgbCss(coreColor, [255, 255, 255], 0.3, fade * 0.58));
        grad.addColorStop(0.89, lerpRgbCss(coreColor, [255, 255, 255], 0.2, fade * 0.22));
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        fgCtx.fillStyle = grad;
        fgCtx.beginPath();
        fgCtx.arc(cx, cy, r, 0, Math.PI * 2);
        fgCtx.fill();
      });

      if (!ecoMode) {
        sparkles.forEach((sp) => {
          const sx = ((sp.x + Math.sin(t * 0.2 + sp.phase) * 0.03 + 1) % 1) * fw;
          const sy = ((sp.y - t * 0.012 + 10) % 1) * fh;
          const twinkle = 0.18 + 0.64 * Math.pow(0.5 + 0.5 * Math.sin(t * sp.speed + sp.phase), 2);
          fgCtx.fillStyle = `rgba(224, 242, 254, ${twinkle.toFixed(3)})`;
          fgCtx.beginPath();
          fgCtx.arc(sx, sy, sp.r, 0, Math.PI * 2);
          fgCtx.fill();
        });
      }
      fgCtx.restore();

      if (!ecoMode) {
        t += dt;
        rafId = requestAnimationFrame(draw);
      }
    };

    repaintEcoRef.current = () => draw();
    rafId = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      repaintEcoRef.current = null;
    };
  }, [ecoMode, stepColors]);

  useEffect(() => {
    if (ecoMode) repaintEcoRef.current?.();
  }, [ecoMode, primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon]);

  return (
    <>
      <canvas
        ref={bgCanvasRef}
        className="absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)] blur-[16px] saturate-[1.2]"
      />
      <canvas
        ref={fgCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none blur-[3.2px]"
      />
    </>
  );
};

const ShootingStarsCanvas: React.FC<{
  primaryHex: string;
  accentHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, accentHex, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, primaryHex, accentHex);

  useEffect(() => {
    if (ecoMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = 1280;
    let logicalH = 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      logicalW = parent.clientWidth || 1280;
      logicalH = parent.clientHeight || 720;
      applyScaledCanvas(canvas, ctx, logicalW, logicalH);
    };
    resize();
    window.addEventListener('resize', resize);

    interface Meteor {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      len: number;
      role: 'accent' | 'primary';
    }

    const meteors: Meteor[] = [];
    let rafId = 0;
    let nextSpawnFrames = 90;
    let lastTime = performance.now();
    let needsClear = false;

    const spawnMeteor = () => {
      const w = logicalW;
      const h = logicalH;
      const fromLeft = Math.random() > 0.35;
      const startX = fromLeft ? w * (0.1 + Math.random() * 0.5) : w * (0.45 + Math.random() * 0.45);
      const startY = h * (0.04 + Math.random() * 0.24);
      const speed = 7 + Math.random() * 4.5;
      const angle = fromLeft ? Math.PI * 0.18 + Math.random() * 0.14 : Math.PI * 0.82 - Math.random() * 0.14;
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 34 + Math.random() * 20,
        len: 75 + Math.random() * 55,
        role: Math.random() > 0.45 ? 'accent' : 'primary',
      });
    };

    const loop = (now = performance.now()) => {
      if (HANDHELD_MIN_FRAME_MS > 0 && now - lastTime < HANDHELD_MIN_FRAME_MS) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const frameScale = Math.min(3, dt * 60);
      const c = stepColors.current(dt, false);

      const w = logicalW;
      const h = logicalH;

      nextSpawnFrames -= frameScale;
      if (nextSpawnFrames <= 0) {
        spawnMeteor();
        nextSpawnFrames = 190 + Math.floor(Math.random() * 240);
      }

      if (meteors.length === 0) {
        if (needsClear) {
          ctx.clearRect(0, 0, w, h);
          needsClear = false;
        }
        rafId = requestAnimationFrame(loop);
        return;
      }

      ctx.clearRect(0, 0, w, h);
      needsClear = true;

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx * frameScale;
        m.y += m.vy * frameScale;
        m.life += frameScale;

        const progress = m.life / m.maxLife;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);

        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;

        const grad = ctx.createLinearGradient(tx, ty, m.x, m.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.65, m.role === 'accent' ? c.accentHex : c.primaryHex);
        grad.addColorStop(1, '#ffffff');

        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [ecoMode, stepColors]);

  if (ecoMode) return null;
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

interface BuildingSpec {
  x: number;
  w: number;
  h: number;
  roof: 'flat' | 'spire' | 'stepped';
  windows: Array<{
    wx: number;
    wy: number;
    ww: number;
    wh: number;
    warm: boolean;
    alpha: number;
    twinkleDur: string;
    twinkleDelay: string;
  }>;
}

const CyberCitySkyline: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, ecoMode }) => {
  const buildings = useMemo<BuildingSpec[]>(() => {
    const specs: Array<Omit<BuildingSpec, 'windows'>> = [
      { x: -10, w: 58, h: 42, roof: 'flat' },
      { x: 42, w: 62, h: 78, roof: 'flat' },
      { x: 96, w: 54, h: 112, roof: 'stepped' },
      { x: 142, w: 72, h: 94, roof: 'flat' },
      { x: 208, w: 56, h: 138, roof: 'stepped' },
      { x: 256, w: 76, h: 82, roof: 'flat' },
      { x: 324, w: 52, h: 64, roof: 'flat' },
      { x: 370, w: 64, h: 46, roof: 'flat' },
      { x: 428, w: 58, h: 58, roof: 'flat' },
      { x: 482, w: 72, h: 38, roof: 'flat' },
      { x: 548, w: 60, h: 52, roof: 'flat' },
      { x: 602, w: 74, h: 34, roof: 'flat' },
      { x: 670, w: 62, h: 48, roof: 'flat' },
      { x: 726, w: 68, h: 40, roof: 'flat' },
      { x: 788, w: 56, h: 60, roof: 'flat' },
      { x: 838, w: 66, h: 44, roof: 'flat' },
      { x: 898, w: 58, h: 70, roof: 'flat' },
      { x: 950, w: 70, h: 96, roof: 'flat' },
      { x: 1012, w: 62, h: 122, roof: 'stepped' },
      { x: 1066, w: 78, h: 86, roof: 'flat' },
      { x: 1138, w: 58, h: 158, roof: 'spire' },
      { x: 1190, w: 74, h: 104, roof: 'flat' },
      { x: 1258, w: 66, h: 116, roof: 'stepped' },
      { x: 1318, w: 62, h: 74, roof: 'flat' },
      { x: 1372, w: 76, h: 92, roof: 'flat' },
    ];

    return specs.map((b, bIdx) => {
      const windows: BuildingSpec['windows'] = [];
      const cols = Math.max(2, Math.floor((b.w - 14) / 8));
      const rows = Math.max(2, Math.floor((b.h - 16) / 9));
      const baseTop = 200 - b.h + 10;

      for (let r = 0; r < rows; r++) {
        const floorSeed = ((bIdx * 17 + r * 29) % 19) / 19;
        if (floorSeed < 0.36) continue;

        for (let c = 0; c < cols; c++) {
          const hash = ((bIdx * 43 + r * 23 + c * 31) % 29) / 29;
          if (hash < 0.66) continue;
          const tSeed = (bIdx * 11 + r * 7 + c * 13) % 10;
          windows.push({
            wx: b.x + 7 + c * 8,
            wy: baseTop + r * 9,
            ww: 3.5,
            wh: 3.5,
            warm: hash < 0.88,
            alpha: 0.55 + (hash - 0.66) * 1.3,
            twinkleDur: `${2.1 + tSeed * 0.35}s`,
            twinkleDelay: `${(tSeed * 0.43).toFixed(2)}s`,
          });
        }
      }
      return { ...b, windows };
    });
  }, []);

  // Deep indigo-slate navy matching the translucent UI panels instead of pitch black
  const buildingFill = '#091138';
  const buildingStroke = 'rgba(129, 140, 248, 0.22)';

  return (
    <>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[16%] h-[22%] blur-2xl opacity-45"
        style={{
          background: `radial-gradient(ellipse 35% 75% at 18% 95%, ${secondaryHex}38 0%, transparent 70%),
                       radial-gradient(ellipse 40% 80% at 82% 95%, ${primaryHex}33 0%, transparent 72%),
                       radial-gradient(ellipse 50% 60% at 50% 100%, #38bdf822 0%, transparent 75%)`,
        }}
      />

      <svg
        className="absolute left-0 right-0 bottom-[16%] w-full h-[25%] pointer-events-none"
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
      >
        {buildings.map((b, idx) => {
          const topY = 200 - b.h;
          return (
            <g key={idx}>
              {b.roof === 'stepped' && (
                <rect
                  x={b.x + b.w * 0.22}
                  y={topY - 12}
                  width={b.w * 0.56}
                  height={12}
                  fill={buildingFill}
                  stroke={buildingStroke}
                  strokeWidth="0.8"
                />
              )}
              {b.roof === 'spire' && (
                <>
                  <rect
                    x={b.x + b.w * 0.2}
                    y={topY - 16}
                    width={b.w * 0.6}
                    height={16}
                    fill={buildingFill}
                    stroke={buildingStroke}
                    strokeWidth="0.8"
                  />
                  <rect
                    x={b.x + b.w * 0.36}
                    y={topY - 30}
                    width={b.w * 0.28}
                    height={14}
                    fill={buildingFill}
                    stroke={buildingStroke}
                    strokeWidth="0.8"
                  />
                  <line
                    x1={b.x + b.w * 0.5}
                    y1={topY - 30}
                    x2={b.x + b.w * 0.5}
                    y2={topY - 50}
                    stroke={primaryHex}
                    strokeOpacity="0.6"
                    strokeWidth="1.4"
                  />
                </>
              )}
              <rect
                x={b.x}
                y={topY}
                width={b.w}
                height={b.h}
                fill={buildingFill}
                stroke={buildingStroke}
                strokeWidth="0.9"
              />
              {b.windows.map((w, wIdx) => {
                const animWindow = !ecoMode && wIdx % 4 === 0;
                return (
                  <rect
                    key={wIdx}
                    x={w.wx}
                    y={w.wy}
                    width={w.ww}
                    height={w.wh}
                    rx="0.6"
                    fill={w.warm ? '#fde68a' : '#bae6fd'}
                    opacity={ecoMode ? w.alpha * 0.4 : w.alpha}
                    className={animWindow ? 'animate-pulse' : ''}
                    style={
                      animWindow
                        ? {
                            animationDuration: w.twinkleDur,
                            animationDelay: w.twinkleDelay,
                          }
                        : undefined
                    }
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </>
  );
};

const SkyGradientCanvas: React.FC<{
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  ecoMode: boolean;
}> = ({ primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon, ecoMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stepColors = useSmoothThemeRef(primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon);
  const mountedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 256;
    const h = 144;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const isInitialMount = !mountedRef.current;
    mountedRef.current = true;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const paint = (dt: number, snap: boolean) => {
      const c = stepColors.current(dt, snap);

      ctx.clearRect(0, 0, w, h);

      // Smooth elliptical sky gradient (replaces non-animatable CSS radial-gradient)
      ctx.save();
      ctx.translate(w * 0.5, h * 0.62);
      ctx.scale(1.2, 0.78);
      const rMax = Math.max(w, h) * 0.85;
      const skyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rMax);
      skyGrad.addColorStop(0, lerpRgbCss(c.skyHorizonRgb, c.skyHorizonRgb, 0, 1));
      skyGrad.addColorStop(0.44, lerpRgbCss(c.skyMidRgb, c.skyMidRgb, 0, 1));
      skyGrad.addColorStop(1, lerpRgbCss(c.skyTopRgb, c.skyTopRgb, 0, 1));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();

      // Ambient central atmospheric glow
      ctx.save();
      ctx.translate(w * 0.5, h * 0.44);
      ctx.scale(1.15, 0.72);
      const glowR = w * 0.44;
      const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
      if (ecoMode) {
        glowGrad.addColorStop(0, 'rgba(168, 85, 247, 0.12)');
        glowGrad.addColorStop(0.7, 'rgba(15, 23, 42, 0)');
      } else {
        glowGrad.addColorStop(0, lerpRgbCss(c.primaryRgb, c.primaryRgb, 0, 0.2));
        glowGrad.addColorStop(0.45, lerpRgbCss(c.secondaryRgb, c.secondaryRgb, 0, 0.14));
        glowGrad.addColorStop(0.75, 'rgba(3, 7, 28, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();
    };

    if (isInitialMount) {
      paint(0, true);
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      paint(dt, false);
      if (elapsed < activeCanvasColorDurationSec + 0.05) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [primaryHex, secondaryHex, accentHex, skyTop, skyMid, skyHorizon, ecoMode, stepColors]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

export const SynthwaveBackdrop: React.FC<SynthwaveBackdropProps> = React.memo(({
  palette,
  backdropStyle,
  ecoMode,
  minimalMode = false,
  colorTransitionMs = 1000,
  backdropTransitionMs = 950,
}) => {
  activeCanvasColorDurationSec = Math.max(0.08, colorTransitionMs / 1000);
  const backdropFadeSec = Math.max(0.15, backdropTransitionMs / 1000);
  const theme = PALETTE_THEMES[palette];

  const stars = useMemo(() => {
    const items: Array<{ id: number; left: string; top: string; size: number; opacity: number; delay: string }> = [];
    for (let i = 0; i < 60; i++) {
      const seedA = ((i * 73 + 19) % 97) / 97;
      const seedB = ((i * 41 + 11) % 89) / 89;
      items.push({
        id: i,
        left: `${(seedA * 98 + 1).toFixed(2)}%`,
        top: `${(seedB * 62 + 2).toFixed(2)}%`,
        size: i % 6 === 0 ? 2.5 : 1.5,
        opacity: 0.28 + (i % 4) * 0.18,
        delay: `${((i * 0.4) % 4).toFixed(1)}s`,
      });
    }
    return items;
  }, []);

  const rainDrops = useMemo(() => {
    return Array.from({ length: 34 }).map((_, i) => ({
      id: i,
      left: `${((i * 27 + 5) % 98) + 1}%`,
      height: `${22 + (i % 5) * 14}px`,
      duration: `${1.8 + (i % 6) * 0.4}s`,
      delay: `${((i * 0.33) % 2.4).toFixed(2)}s`,
      isAccent: i % 3 === 0,
    }));
  }, []);

  const effectiveStyle: BackdropStyle = minimalMode && backdropStyle === 'grid' ? 'void' : backdropStyle;
  const isFullBleedCanvas =
    effectiveStyle === 'fluid' || effectiveStyle === 'ribbon' || effectiveStyle === 'bubbles';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none transition-opacity duration-500 ease-in-out"
      style={
        {
          '--grid-line-color': ecoMode ? 'rgba(192, 132, 252, 0.16)' : `var(--theme-grid, ${theme.gridColor})`,
          backgroundColor: '#03071c',
          opacity: ecoMode ? 0.72 : 1,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {!isFullBleedCanvas && (
        <SkyGradientCanvas
          primaryHex={theme.primaryHex}
          secondaryHex={theme.secondaryHex}
          accentHex={theme.accentHex}
          skyTop={theme.skyTop}
          skyMid={theme.skyMid}
          skyHorizon={theme.skyHorizon}
          ecoMode={ecoMode}
        />
      )}

      {/* Starfield & Occasional Shooting Stars for Scenic Nocturnal Backdrops */}
      {effectiveStyle !== 'warp' &&
        effectiveStyle !== 'void' &&
        effectiveStyle !== 'matrix' &&
        effectiveStyle !== 'tunnel' &&
        !isFullBleedCanvas &&
        effectiveStyle !== 'prism' && (
        <div className="absolute inset-x-0 top-0 h-[68%]">
          {stars.map((star) => (
            <span
              key={star.id}
              className={`absolute rounded-full bg-indigo-100 ${!ecoMode && star.id % 3 === 0 ? 'animate-pulse' : ''}`}
              style={{
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                opacity: ecoMode ? star.opacity * 0.4 : star.opacity,
                animationDuration: '4.5s',
                animationDelay: star.delay,
              }}
            />
          ))}
          <ShootingStarsCanvas
            primaryHex={theme.primaryHex}
            accentHex={theme.accentHex}
            ecoMode={ecoMode}
          />
        </div>
      )}

      {/* Smooth Animated Crossfade Across All 9 Graphic Backdrops */}
      <AnimatePresence mode="sync">
        {effectiveStyle === 'grid' && (
          <motion.div
            key="backdrop-grid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            {/* Sunset Orb positioned lower so horizon sits cleanly below Flip Clock date */}
            <div
              className="absolute left-1/2 bottom-[22%] -translate-x-1/2 w-[260px] sm:w-[340px] md:w-[400px] h-[120px] sm:h-[165px] md:h-[195px] overflow-hidden transition-opacity duration-500"
              style={{ opacity: ecoMode ? 0.16 : 0.34 }}
            >
              <div
                className="w-full h-[200%] rounded-full"
                style={{
                  background: `linear-gradient(180deg, #fde047 0%, var(--theme-primary, ${theme.primaryHex}) 48%, var(--theme-secondary, ${theme.secondaryHex}) 100%)`,
                  maskImage:
                    'repeating-linear-gradient(to bottom, #000 0px, #000 11px, transparent 11px, transparent 16px)',
                  WebkitMaskImage:
                    'repeating-linear-gradient(to bottom, #000 0px, #000 11px, transparent 11px, transparent 16px)',
                }}
              />
            </div>

            <svg
              className="absolute left-0 right-0 bottom-[22%] w-full h-12 sm:h-16 text-[#050a24]/95"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
            >
              <path
                fill="currentColor"
                d="M0,120 L0,96 L95,58 L180,88 L290,34 L390,82 L495,46 L615,92 L720,40 L835,88 L955,30 L1080,86 L1190,48 L1310,84 L1440,52 L1440,120 Z"
              />
            </svg>

            <div
              className="absolute inset-x-0 bottom-0 h-[22%] overflow-hidden"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(11, 16, 52, 0.94) 0%, rgba(5, 9, 32, 0.98) 55%, #020515 100%)',
              }}
            >
              <div className={`synth-grid-plane ${ecoMode ? 'synth-grid-paused opacity-45' : 'opacity-100'}`} />
              <div
                className="absolute inset-x-0 top-0 h-[2px] z-10"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, var(--theme-accent-88, ${theme.accentHex}88) 20%, var(--theme-primary, ${theme.primaryHex}) 50%, var(--theme-accent-88, ${theme.accentHex}88) 80%, transparent 100%)`,
                  boxShadow: ecoMode
                    ? 'none'
                    : `0 0 16px var(--theme-primary-cc, ${theme.primaryHex}cc), 0 0 36px var(--theme-secondary-88, ${theme.secondaryHex}88)`,
                }}
              />
              <div
                className="absolute inset-x-0 top-0 h-20"
                style={{
                  background: `linear-gradient(to bottom, var(--theme-primary-1f, ${theme.primaryHex}1f) 0%, transparent 100%)`,
                }}
              />
            </div>
          </motion.div>
        )}

        {effectiveStyle === 'warp' && (
          <motion.div
            key="backdrop-warp"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <StarWarpCanvas
              primaryHex={theme.primaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'wave' && (
          <motion.div
            key="backdrop-wave"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <SynthWaveCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'rain' && (
          <motion.div
            key="backdrop-rain"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            {!ecoMode &&
              rainDrops.map((drop) => (
                <span
                  key={drop.id}
                  className="cyber-rain-streak absolute top-0 w-[1.5px] rounded-full opacity-75"
                  style={{
                    left: drop.left,
                    height: drop.height,
                    animationDuration: drop.duration,
                    animationDelay: drop.delay,
                    background: `linear-gradient(to bottom, transparent, ${
                      drop.isAccent
                        ? `var(--theme-accent, ${theme.accentHex})`
                        : `var(--theme-primary, ${theme.primaryHex})`
                    })`,
                  }}
                />
              ))}

            <CyberCitySkyline
              primaryHex={`var(--theme-primary, ${theme.primaryHex})`}
              secondaryHex={`var(--theme-secondary, ${theme.secondaryHex})`}
              ecoMode={ecoMode}
            />

            <div
              className="absolute inset-x-0 bottom-0 h-[16%]"
              style={{
                background: 'linear-gradient(to bottom, #070d2e 0%, #050a24 55%, #03071c 100%)',
                borderTop: `1px solid var(--theme-primary-33, ${theme.primaryHex}33)`,
              }}
            >
              <div
                className="w-full h-full opacity-25"
                style={{
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 5px, var(--theme-accent-24, ${theme.accentHex}24) 6px, transparent 8px)`,
                }}
              />
            </div>
          </motion.div>
        )}

        {effectiveStyle === 'aurora' && (
          <motion.div
            key="backdrop-aurora"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            {/* Soft Atmospheric Northern Lights + Rippling Polar Lake Canvas */}
            <AuroraCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />

            {/* Low Arctic Mountain Ridge */}
            <svg
              className="absolute left-0 right-0 bottom-[16%] w-full h-[11%] text-[#050b29]/95"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
            >
              <path
                fill="currentColor"
                d="M0,120 L0,90 L130,52 L240,86 L375,36 L510,84 L640,56 L770,92 L910,42 L1065,86 L1200,44 L1335,82 L1440,58 L1440,120 Z"
              />
            </svg>

            {/* Delicate Horizon Line Separating Mountains and Rippling Lake */}
            <div
              className="absolute inset-x-0 bottom-[16%] h-[1px]"
              style={{
                background: `linear-gradient(90deg, transparent 5%, var(--theme-accent-55, ${theme.accentHex}55) 50%, transparent 95%)`,
              }}
            />
          </motion.div>
        )}

        {effectiveStyle === 'fluid' && (
          <motion.div
            key="backdrop-fluid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <FluidColorMeshCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              skyTop={theme.skyTop}
              skyMid={theme.skyMid}
              skyHorizon={theme.skyHorizon}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'ribbon' && (
          <motion.div
            key="backdrop-ribbon"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <MeshRibbonCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              skyTop={theme.skyTop}
              skyMid={theme.skyMid}
              skyHorizon={theme.skyHorizon}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'bubbles' && (
          <motion.div
            key="backdrop-bubbles"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <BokehBubblesCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              skyTop={theme.skyTop}
              skyMid={theme.skyMid}
              skyHorizon={theme.skyHorizon}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'matrix' && (
          <motion.div
            key="backdrop-matrix"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <MatrixRainCanvas
              primaryHex={theme.primaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'highway' && (
          <motion.div
            key="backdrop-highway"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <NeonHighwayCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'tunnel' && (
          <motion.div
            key="backdrop-tunnel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <NeonTunnelCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'fireflies' && (
          <motion.div
            key="backdrop-fireflies"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <FirefliesCanvas
              primaryHex={theme.primaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'prism' && (
          <motion.div
            key="backdrop-prism"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <PrismRaysCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
          </motion.div>
        )}

        {effectiveStyle === 'void' && (
          <motion.div
            key="backdrop-void"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: backdropFadeSec, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <QuietAbyssCanvas
              primaryHex={theme.primaryHex}
              secondaryHex={theme.secondaryHex}
              accentHex={theme.accentHex}
              ecoMode={ecoMode}
            />
            <div
              className="absolute inset-x-0 bottom-[22%] h-[1px] opacity-28"
              style={{
                background: `linear-gradient(90deg, transparent, var(--theme-primary-66, ${theme.primaryHex}66), var(--theme-accent-66, ${theme.accentHex}66), transparent)`,
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
