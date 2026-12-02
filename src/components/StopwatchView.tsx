import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { NeonPalette, X55Button } from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

export interface LapRecord {
  id: number;
  splitMs: number;
  totalMs: number;
}

interface StopwatchViewProps {
  palette: NeonPalette;
  ecoMode: boolean;
  buttonSound: boolean;
  running: boolean;
  laps: LapRecord[];
  getElapsedMs: () => number;
  onToggle: () => void;
  onLap: () => void;
  onReset: () => void;
  onBackToClock?: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

function formatMs(ms: number): { main: string; centis: string; hasHours: boolean } {
  const totalCentis = Math.floor(ms / 10);
  const centis = String(totalCentis % 100).padStart(2, '0');
  const totalSeconds = Math.floor(totalCentis / 100);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const minutes = String(Math.floor(totalSeconds / 60) % 60).padStart(2, '0');
  const hours = Math.floor(totalSeconds / 3600);
  const hasHours = hours > 0;
  const main = hasHours ? `${String(hours).padStart(2, '0')}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
  return { main, centis, hasHours };
}

export const StopwatchView: React.FC<StopwatchViewProps> = ({
  palette,
  ecoMode,
  buttonSound,
  running,
  laps,
  getElapsedMs,
  onToggle,
  onLap,
  onReset,
  onBackToClock,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const [elapsedMs, setElapsedMs] = useState<number>(() => getElapsedMs());
  const lapsScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setElapsedMs(getElapsedMs());
    if (!running) return;
    let rafId = 0;

    const tick = () => {
      setElapsedMs(getElapsedMs());
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, laps.length, getElapsedMs]);

  const handleToggle = useCallback(() => {
    onToggle();
  }, [onToggle]);

  const handleReset = useCallback(() => {
    onReset();
    setElapsedMs(0);
  }, [onReset]);

  const handleLap = useCallback(() => {
    onLap();
  }, [onLap]);

  // Register full X55 controller shortcuts for Stopwatch
  useEffect(() => {
    if (!onRegisterX55) return;
    const handler = (btn: X55Button): boolean => {
      if (btn === 'A') {
        handleToggle();
        return true;
      }
      if (btn === 'X') {
        handleLap();
        return true;
      }
      if (btn === 'Y') {
        handleReset();
        return true;
      }
      if (btn === 'UP') {
        lapsScrollRef.current?.scrollBy({ top: -72, behavior: 'smooth' });
        return true;
      }
      if (btn === 'DOWN') {
        lapsScrollRef.current?.scrollBy({ top: 72, behavior: 'smooth' });
        return true;
      }
      if (btn === 'B' && onBackToClock) {
        if (buttonSound) synthAudio.playUiTick();
        onBackToClock();
        return true;
      }
      return false;
    };
    onRegisterX55(handler);
    return () => onRegisterX55(null);
  }, [onRegisterX55, handleToggle, handleLap, handleReset, onBackToClock, buttonSound]);

  const { main, centis, hasHours } = formatMs(elapsedMs);

  let fastestId: number | null = null;
  let slowestId: number | null = null;
  if (laps.length >= 2) {
    let min = Infinity;
    let max = -Infinity;
    for (const lap of laps) {
      if (lap.splitMs < min) {
        min = lap.splitMs;
        fastestId = lap.id;
      }
      if (lap.splitMs > max) {
        max = lap.splitMs;
        slowestId = lap.id;
      }
    }
  }

  const hasLaps = laps.length > 0;

  const mainFontSize = hasHours
    ? hasLaps
      ? 'clamp(3rem, min(10.5cqw, 20cqh), 7.8rem)'
      : 'clamp(3.8rem, min(13.2cqw, 27cqh), 10.2rem)'
    : hasLaps
    ? 'clamp(4rem, min(14cqw, 25cqh), 10.5rem)'
    : 'clamp(5.2rem, min(18.5cqw, 35cqh), 14.5rem)';

  const centisFontSize = hasHours
    ? hasLaps
      ? 'clamp(1.6rem, min(5cqw, 10cqh), 3.8rem)'
      : 'clamp(2.1rem, min(6.6cqw, 13cqh), 5.2rem)'
    : hasLaps
    ? 'clamp(2.1rem, min(6.5cqw, 12cqh), 5rem)'
    : 'clamp(2.8rem, min(8.8cqw, 16cqh), 6.8rem)';

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col items-center justify-center px-4">
      {/* Main Hero Stopwatch Readout — Centered as a balanced unit, zero-jitter locked char widths + automatic HH:MM:SS scaling */}
      <motion.div
        layout
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full flex items-baseline justify-center gap-1 sm:gap-2 select-none"
      >
        <div
          className="flex justify-end items-baseline font-clock font-extrabold text-white leading-none transition-all duration-300"
          style={{
            fontSize: mainFontSize,
            textShadow: ecoMode
              ? 'none'
              : `0 0 16px rgba(255,255,255,0.65), 0 0 38px ${theme.primaryHex}cc`,
          }}
        >
          {main.split('').map((ch, idx) => (
            <span
              key={idx}
              className={`inline-flex justify-center shrink-0 ${ch === ':' ? 'w-[0.36em]' : 'w-[0.76em]'}`}
            >
              {ch}
            </span>
          ))}
        </div>

        <div
          className="flex justify-start items-baseline font-clock font-bold leading-none transition-all duration-300 shrink-0"
          style={{
            width: '1.86em',
            fontSize: centisFontSize,
            color: theme.accentHex,
            textShadow: ecoMode ? 'none' : `0 0 22px ${theme.accentHex}aa`,
          }}
        >
          <span className="inline-flex justify-center w-[0.32em] shrink-0">.</span>
          {centis.split('').map((ch, idx) => (
            <span key={idx} className="inline-flex justify-center w-[0.76em] shrink-0">
              {ch}
            </span>
          ))}
        </div>
      </motion.div>

      {/* Glossy Floor Reflection when no laps table is open */}
      <AnimatePresence>
        {!hasLaps && (
          <motion.div
            key="sw-reflection"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            aria-hidden="true"
            className="reflection-surface mt-1 w-full flex items-baseline justify-center gap-1 sm:gap-2 h-12 sm:h-16 overflow-hidden"
          >
            <div
              className="flex justify-end items-baseline font-clock font-extrabold leading-none"
              style={{
                fontSize: mainFontSize,
                color: theme.primaryHex,
                textShadow: `0 0 24px ${theme.primaryHex}`,
              }}
            >
              {main.split('').map((ch, idx) => (
                <span
                  key={idx}
                  className={`inline-flex justify-center shrink-0 ${ch === ':' ? 'w-[0.36em]' : 'w-[0.76em]'}`}
                >
                  {ch}
                </span>
              ))}
            </div>
            <div
              className="flex justify-start items-baseline font-clock font-bold leading-none shrink-0"
              style={{
                width: '1.86em',
                fontSize: centisFontSize,
                color: theme.accentHex,
              }}
            >
              <span className="inline-flex justify-center w-[0.32em] shrink-0">.</span>
              {centis.split('').map((ch, idx) => (
                <span key={idx} className="inline-flex justify-center w-[0.76em] shrink-0">
                  {ch}
                </span>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Translucent Frosted Glass Action Controls with X55 Badges */}
      <motion.div
        layout
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
      >
        <button
          type="button"
          onClick={handleToggle}
          className="min-h-[48px] px-7 py-2.5 rounded-xl font-semibold text-base text-white flex items-center gap-2.5 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-[7px]"
          style={{
            background: running
              ? 'rgba(225, 29, 72, 0.52)'
              : `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
            border: running ? '1px solid rgba(251, 113, 133, 0.7)' : `1px solid ${theme.primaryHex}b5`,
            boxShadow: ecoMode
              ? 'none'
              : running
              ? '0 0 22px rgba(244, 63, 94, 0.35), inset 0 1px 0 rgba(255,255,255,0.2)'
              : `0 0 24px ${theme.primaryHex}40, inset 0 1px 0 rgba(255,255,255,0.22)`,
          }}
        >
          {running ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          <span>{running ? 'Tạm dừng' : elapsedMs > 0 ? 'Tiếp tục' : 'Bắt đầu'}</span>
          <span className="font-clock text-[10px] opacity-75 ml-0.5">[A]</span>
        </button>

        <button
          type="button"
          onClick={handleLap}
          disabled={!running && elapsedMs === 0}
          className="min-h-[48px] px-6 py-2.5 rounded-xl font-semibold text-base text-white bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 disabled:text-indigo-200/45 disabled:border-indigo-300/12 flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <Flag className="w-4 h-4" style={{ color: theme.accentHex }} />
          <span>Ghi vòng</span>
          <span className="font-clock text-[10px] opacity-70">[X]</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={elapsedMs === 0 && laps.length === 0}
          className="min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-base text-white bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 disabled:text-indigo-200/45 disabled:border-indigo-300/12 flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Đặt lại</span>
          <span className="font-clock text-[10px] opacity-70">[Y]</span>
        </button>
      </motion.div>

      {/* Smooth Animated Translucent Lap Splits Table */}
      <AnimatePresence>
        {hasLaps && (
          <motion.div
            ref={lapsScrollRef}
            key="laps-panel"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="mt-5 w-full max-w-2xl max-h-40 overflow-y-auto neon-scroll rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] shadow-[0_8px_24px_rgba(2,5,21,0.36),inset_0_1px_0_rgba(255,255,255,0.08)] divide-y divide-indigo-300/15"
          >
            <AnimatePresence initial={false}>
              {laps.map((lap) => {
                const split = formatMs(lap.splitMs);
                const total = formatMs(lap.totalMs);
                const isFastest = lap.id === fastestId;
                const isSlowest = lap.id === slowestId;
                return (
                  <motion.div
                    key={lap.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex items-center justify-between px-5 py-2.5 text-sm sm:text-base"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-indigo-100">Vòng {String(lap.id).padStart(2, '0')}</span>
                      {isFastest && <span className="text-xs font-semibold text-cyan-300">· Nhanh nhất</span>}
                      {isSlowest && <span className="text-xs font-semibold text-rose-300">· Chậm nhất</span>}
                    </div>
                    <div className="flex items-center gap-6 font-mono-num">
                      <span className="font-bold" style={{ color: theme.primaryHex }}>
                        +{split.main}.{split.centis}
                      </span>
                      <span className="text-indigo-200/75 text-xs sm:text-sm">
                        {total.main}.{total.centis}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
