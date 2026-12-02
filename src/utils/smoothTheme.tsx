import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { NeonPalette, PALETTE_THEMES, PaletteTheme } from '../types/clock';

type RgbaTuple = [number, number, number, number];

function parseHexTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [244, 114, 182];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: [number, number, number]): string {
  return `#${rgb
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHexTuple(a);
  const [br, bg, bb] = parseHexTuple(b);
  return toHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]);
}

function parseRgbaTuple(rgba: string): RgbaTuple {
  const m = rgba.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return [232, 121, 249, 0.36];
  return [
    Number(m[1]) || 0,
    Number(m[2]) || 0,
    Number(m[3]) || 0,
    m[4] !== undefined ? Number(m[4]) : 1,
  ];
}

function lerpRgbaString(a: string, b: string, t: number): string {
  const [ar, ag, ab, aa] = parseRgbaTuple(a);
  const [br, bg, bb, ba] = parseRgbaTuple(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  const alpha = (aa + (ba - aa) * t).toFixed(3);
  return `rgba(${r}, ${g}, ${bl}, ${alpha})`;
}

function interpolateTheme(from: PaletteTheme, to: PaletteTheme, t: number): PaletteTheme {
  const primaryHex = lerpHex(from.primaryHex, to.primaryHex, t);
  const secondaryHex = lerpHex(from.secondaryHex, to.secondaryHex, t);
  const accentHex = lerpHex(from.accentHex, to.accentHex, t);
  return {
    id: to.id,
    name: to.name,
    primaryHex,
    secondaryHex,
    accentHex,
    gridColor: lerpRgbaString(from.gridColor, to.gridColor, t),
    skyTop: lerpHex(from.skyTop, to.skyTop, t),
    skyMid: lerpHex(from.skyMid, to.skyMid, t),
    skyHorizon: lerpHex(from.skyHorizon, to.skyHorizon, t),
    glowShadow: `0 0 18px ${primaryHex}c2, 0 0 42px ${secondaryHex}6b`,
  };
}

export function useSmoothPalette(palette: NeonPalette, durationMs = 1000): PaletteTheme {
  const [displayTheme, setDisplayTheme] = useState<PaletteTheme>(() => PALETTE_THEMES[palette]);
  const currentRef = useRef<PaletteTheme>(PALETTE_THEMES[palette]);
  const mountedRef = useRef(false);
  const durationRef = useRef(durationMs);
  durationRef.current = durationMs;

  useEffect(() => {
    const target = PALETTE_THEMES[palette];

    if (!mountedRef.current) {
      mountedRef.current = true;
      currentRef.current = target;
      setDisplayTheme(target);
      return;
    }

    const from = currentRef.current;
    if (
      from.primaryHex === target.primaryHex &&
      from.secondaryHex === target.secondaryHex &&
      from.accentHex === target.accentHex &&
      from.skyTop === target.skyTop &&
      from.skyMid === target.skyMid &&
      from.skyHorizon === target.skyHorizon
    ) {
      currentRef.current = target;
      setDisplayTheme(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const durationSec = Math.max(0.08, durationRef.current / 1000);
    let lastEmit = 0;

    const tick = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const progress = Math.min(1, Math.max(0, elapsedSec / durationSec));
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);

      if (progress >= 1) {
        currentRef.current = target;
        setDisplayTheme(target);
        return;
      }

      if (now - lastEmit >= 46) {
        lastEmit = now;
        const nextTheme = interpolateTheme(from, target, ease);
        currentRef.current = nextTheme;
        setDisplayTheme(nextTheme);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [palette]);

  return displayTheme;
}

const SmoothThemeContext = createContext<PaletteTheme | null>(null);

export const SmoothThemeProvider: React.FC<{
  value: PaletteTheme;
  children: React.ReactNode;
}> = ({ value, children }) => {
  return <SmoothThemeContext.Provider value={value}>{children}</SmoothThemeContext.Provider>;
};

export function usePaletteTheme(palette: NeonPalette): PaletteTheme {
  const ctx = useContext(SmoothThemeContext);
  return ctx ?? PALETTE_THEMES[palette];
}
