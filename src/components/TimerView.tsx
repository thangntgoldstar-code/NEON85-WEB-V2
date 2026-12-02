import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { ALARM_SOUND_OPTIONS, AlarmSoundId, NeonPalette, X55Button } from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface TimerViewProps {
  palette: NeonPalette;
  ecoMode: boolean;
  buttonSound: boolean;
  modalPortal?: HTMLElement | null;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
  soundId: AlarmSoundId;
  onApplyPreset: (secs: number) => void;
  onAdjustTime: (deltaSeconds: number) => void;
  onToggle: () => void;
  onReset: () => void;
  onSelectSound: (id: AlarmSoundId) => void;
  onBackToClock?: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

const PRESETS = [
  { label: '1 phút', seconds: 60 },
  { label: '5 phút', seconds: 300 },
  { label: '10 phút', seconds: 600 },
  { label: '25 phút', seconds: 1500 },
];

export const TimerView: React.FC<TimerViewProps> = ({
  palette,
  ecoMode,
  buttonSound,
  modalPortal = null,
  totalSeconds,
  remainingSeconds,
  running,
  finished,
  soundId,
  onApplyPreset,
  onAdjustTime,
  onToggle,
  onReset,
  onSelectSound,
  onBackToClock,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);

  const applyPreset = (secs: number) => {
    onApplyPreset(secs);
  };

  const adjustTime = (deltaSeconds: number) => {
    onAdjustTime(deltaSeconds);
  };

  const handleToggle = () => {
    onToggle();
  };

  const handleReset = () => {
    onReset();
  };

  const x55HandlerRef = useRef<(btn: X55Button) => boolean>(() => false);
  x55HandlerRef.current = (btn: X55Button): boolean => {
    if (soundPickerOpen) {
      if (btn === 'UP' || btn === 'DOWN') {
        const idx = ALARM_SOUND_OPTIONS.findIndex((o) => o.id === soundId);
        const delta = btn === 'UP' ? -1 : 1;
        const next = ALARM_SOUND_OPTIONS[(idx + delta + ALARM_SOUND_OPTIONS.length) % ALARM_SOUND_OPTIONS.length];
        onSelectSound(next.id);
        synthAudio.playSinglePhrase(next.id);
        return true;
      }
      if (btn === 'A' || btn === 'B' || btn === 'START') {
        if (buttonSound) synthAudio.playUiTick();
        setSoundPickerOpen(false);
        return true;
      }
      if (btn === 'SELECT') return false;
      return true;
    }

    if (btn === 'A') {
      handleToggle();
      return true;
    }
    if (btn === 'Y') {
      handleReset();
      return true;
    }
    if (btn === 'X') {
      if (buttonSound) synthAudio.playUiTick();
      setSoundPickerOpen(true);
      return true;
    }
    if (btn === 'UP') {
      adjustTime(60);
      return true;
    }
    if (btn === 'DOWN') {
      adjustTime(-60);
      return true;
    }
    if (btn === 'RIGHT') {
      adjustTime(10);
      return true;
    }
    if (btn === 'LEFT') {
      adjustTime(-10);
      return true;
    }
    if (btn === 'B' && onBackToClock) {
      if (buttonSound) synthAudio.playUiTick();
      onBackToClock();
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!onRegisterX55) return;
    onRegisterX55((btn) => x55HandlerRef.current(btn));
    return () => onRegisterX55(null);
  }, [onRegisterX55]);

  const hrs = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);
  const secs = remainingSeconds % 60;
  const formatted =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const radius = 108;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const selectedSoundMeta = ALARM_SOUND_OPTIONS.find((s) => s.id === soundId) ?? ALARM_SOUND_OPTIONS[0];

  const soundPickerModal = (
    <AnimatePresence>
      {soundPickerOpen && (
        <motion.div
          key="timer-sound-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setSoundPickerOpen(false)}
          className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/38 backdrop-blur-[2px]"
        >
          <motion.div
            key="timer-sound-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#08113d]/48 p-5 shadow-[0_16px_48px_rgba(2,5,21,0.6),inset_0_1px_0_rgba(255,255,255,0.1)] space-y-3.5 backdrop-blur-[10px]"
            style={{ border: `1px solid ${theme.primaryHex}55` }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music2 className="w-5 h-5" style={{ color: theme.primaryHex }} />
                <h3 className="text-lg font-bold text-white">Chọn chuông đếm ngược</h3>
              </div>
              <button
                type="button"
                onClick={() => setSoundPickerOpen(false)}
                aria-label="Đóng chọn chuông"
                className="p-1.5 text-indigo-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {ALARM_SOUND_OPTIONS.map((opt) => {
                const active = soundId === opt.id;
                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      onSelectSound(opt.id);
                      synthAudio.playSinglePhrase(opt.id);
                    }}
                    style={
                      active
                        ? {
                            backgroundColor: `${theme.primaryHex}33`,
                            borderColor: `${theme.primaryHex}b3`,
                            boxShadow: `0 0 20px ${theme.primaryHex}33`,
                          }
                        : undefined
                    }
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer transition-all backdrop-blur-[4px] ${
                      active
                        ? 'text-white'
                        : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:border-indigo-200/38 hover:bg-[#132370]/46'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform"
                        style={{
                          backgroundColor: active ? theme.primaryHex : 'rgba(129,140,248,0.35)',
                          boxShadow: active ? `0 0 12px ${theme.primaryHex}` : 'none',
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold flex items-center gap-1.5">
                          <span>{opt.name}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryHex }} />}
                        </div>
                        <div className="text-xs text-indigo-200/70 truncate">{opt.description}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        synthAudio.playSinglePhrase(opt.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0b164d]/45 border border-indigo-300/24 hover:border-indigo-200/45 text-xs font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors backdrop-blur-[4px]"
                    >
                      <Volume2 className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                      <span>Nghe thử</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-indigo-200/70">↑/↓ chọn & nghe · A/B đóng</span>
              <button
                type="button"
                onClick={() => setSoundPickerOpen(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer backdrop-blur-[7px]"
                style={{
                  background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
                  border: `1px solid ${theme.primaryHex}b5`,
                  boxShadow: `0 0 18px ${theme.primaryHex}38, inset 0 1px 0 rgba(255,255,255,0.2)`,
                }}
              >
                Xong [A/B]
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-center gap-6 md:gap-14 px-4">
      {/* Left: Giant Circular Neon Progress Ring with wide luminous bloom */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{
          width: 'clamp(250px, min(60cqh, 42cqw), 410px)',
          height: 'clamp(250px, min(60cqh, 42cqw), 410px)',
        }}
      >
        <svg viewBox="-34 -34 308 308" className="w-full h-full -rotate-90 overflow-visible">
          {!ecoMode && (
            <defs>
              <filter id="timerRingGlow" filterUnits="userSpaceOnUse" x="-56" y="-56" width="352" height="352">
                <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="outerGlow" />
                <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="innerGlow" />
                <feMerge>
                  <feMergeNode in="outerGlow" />
                  <feMergeNode in="outerGlow" />
                  <feMergeNode in="innerGlow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          )}
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="rgba(7, 15, 54, 0.36)"
            stroke="rgba(129, 140, 248, 0.16)"
            strokeWidth="8"
          />
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke={finished ? '#fb7185' : theme.primaryHex}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
            filter={ecoMode ? undefined : 'url(#timerRingGlow)'}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {!running && !finished && (
            <div className="flex items-center gap-9 mb-1 text-indigo-300/85">
              <button
                type="button"
                onClick={() => adjustTime(60)}
                aria-label="Tăng 1 phút"
                className="p-2 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronUp className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => adjustTime(10)}
                aria-label="Tăng 10 giây"
                className="p-2 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronUp className="w-6 h-6" />
              </button>
            </div>
          )}

          {/* Fixed-width character slots prevent horizontal jitter */}
          <div
            className={`font-clock flex items-center justify-center font-extrabold text-white leading-none ${
              finished ? 'animate-pulse text-rose-300' : ''
            }`}
            style={{
              fontSize: hrs > 0 ? 'clamp(2.2rem, min(8.5cqh, 6.5cqw), 4rem)' : 'clamp(2.8rem, min(11cqh, 8.5cqw), 5.4rem)',
              textShadow: ecoMode ? 'none' : `0 0 26px ${theme.primaryHex}cc`,
            }}
          >
            {formatted.split('').map((ch, idx) => (
              <span
                key={idx}
                className={`inline-flex justify-center shrink-0 ${ch === ':' ? 'w-[0.36em]' : 'w-[0.76em]'}`}
              >
                {ch}
              </span>
            ))}
          </div>

          {!running && !finished && (
            <div className="flex items-center gap-9 mt-1 text-indigo-300/85">
              <button
                type="button"
                onClick={() => adjustTime(-60)}
                aria-label="Giảm 1 phút"
                className="p-2 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronDown className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => adjustTime(-10)}
                aria-label="Giảm 10 giây"
                className="p-2 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronDown className="w-6 h-6" />
              </button>
            </div>
          )}

          {finished && (
            <span className="mt-2 flex items-center gap-1.5 text-base font-semibold text-rose-300">
              <BellRing className="w-4 h-4" />
              Hết giờ!
            </span>
          )}
        </div>
      </div>

      {/* Right: Translucent Glass Presets + Action Controls + Frosted Sound Selector */}
      <div className="flex flex-col items-center md:items-start gap-4 max-w-md w-full">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide text-center md:text-left">
            Đếm ngược thời gian
          </h2>
          <p className="text-xs sm:text-sm text-indigo-200/75 text-center md:text-left">
            Chọn mốc nhanh hoặc dùng ↑/↓ (±1 phút) · ←/→ (±10 giây)
          </p>
        </div>

        {/* Quick Presets */}
        <div className="grid grid-cols-2 gap-2.5 w-full">
          {PRESETS.map((preset) => {
            const active = totalSeconds === preset.seconds && !running;
            return (
              <button
                key={preset.seconds}
                type="button"
                onClick={() => applyPreset(preset.seconds)}
                style={
                  active
                    ? {
                        backgroundColor: `${theme.primaryHex}34`,
                        borderColor: `${theme.primaryHex}aa`,
                        color: '#ffffff',
                        boxShadow: `0 0 18px ${theme.primaryHex}2e, inset 0 1px 0 rgba(255,255,255,0.14)`,
                      }
                    : undefined
                }
                className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer backdrop-blur-[7px] ${
                  active
                    ? ''
                    : 'bg-[#0a1445]/34 hover:bg-[#111f66]/46 text-indigo-100 border-indigo-300/22 hover:border-indigo-200/40 shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-3 w-full">
          <button
            type="button"
            onClick={handleToggle}
            className="flex-1 min-h-[48px] px-6 py-2.5 rounded-xl font-semibold text-base text-white flex items-center justify-center gap-2 transition-all active:scale-95 whitespace-nowrap cursor-pointer backdrop-blur-[7px]"
            style={{
              background: finished
                ? 'rgba(225, 29, 72, 0.56)'
                : running
                ? 'rgba(225, 29, 72, 0.52)'
                : `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
              border: finished || running ? '1px solid rgba(251, 113, 133, 0.7)' : `1px solid ${theme.primaryHex}b5`,
              boxShadow: ecoMode
                ? 'none'
                : finished || running
                ? '0 0 22px rgba(244, 63, 94, 0.35), inset 0 1px 0 rgba(255,255,255,0.2)'
                : `0 0 24px ${theme.primaryHex}40, inset 0 1px 0 rgba(255,255,255,0.22)`,
            }}
          >
            {finished ? (
              <>
                <BellRing className="w-5 h-5" />
                <span>Tắt chuông</span>
                <span className="font-clock text-[10px] opacity-75">[A]</span>
              </>
            ) : running ? (
              <>
                <Pause className="w-5 h-5" />
                <span>Tạm dừng</span>
                <span className="font-clock text-[10px] opacity-75">[A]</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                <span>Bắt đầu</span>
                <span className="font-clock text-[10px] opacity-75">[A]</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm sm:text-base text-white bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Đặt lại</span>
            <span className="font-clock text-[10px] opacity-70">[Y]</span>
          </button>
        </div>

        {/* Unified Frosted-Glass Sound Selector Trigger */}
        <div className="w-full flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (buttonSound) synthAudio.playUiTick();
              setSoundPickerOpen(true);
            }}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 flex items-center justify-between gap-2 transition-colors cursor-pointer backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm text-indigo-200/85">
              <Music2 className="w-4 h-4 shrink-0" style={{ color: theme.primaryHex }} />
              <span>Chuông báo:</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white">
              <span>{selectedSoundMeta.name}</span>
              <span className="font-clock text-[10px] opacity-65">[X]</span>
              <ChevronDown className="w-4 h-4 text-indigo-300" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => synthAudio.playSinglePhrase(soundId)}
            title="Nghe thử chuông"
            aria-label="Nghe thử chuông"
            className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] hover:text-white transition-colors cursor-pointer"
            style={{ color: theme.accentHex }}
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {modalPortal ? createPortal(soundPickerModal, modalPortal) : soundPickerModal}
    </div>
  );
};
