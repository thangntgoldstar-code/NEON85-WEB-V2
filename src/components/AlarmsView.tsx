import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ChevronLeft, ChevronRight, Plus, Trash2, Volume2, X } from 'lucide-react';
import {
  ALARM_SOUND_OPTIONS,
  AlarmItem,
  AlarmSoundId,
  NeonPalette,
  X55Button,
} from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface AlarmsViewProps {
  now: Date;
  alarms: AlarmItem[];
  is24Hour: boolean;
  palette: NeonPalette;
  buttonSound: boolean;
  modalPortal: HTMLElement | null;
  onAddAlarm: (alarm: Omit<AlarmItem, 'id'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onBackToClock?: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const PRESET_LABELS = ['Thức dậy', 'Chào buổi sáng', 'Nghỉ ngơi', 'Giờ chơi retro', 'Uống nước', 'Họp / Việc'];

function formatDisplayTime(time24: string, is24Hour: boolean): { time: string; period?: string } {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  if (is24Hour) {
    return { time: `${String(h).padStart(2, '0')}:${mStr}` };
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return { time: `${String(h12).padStart(2, '0')}:${mStr}`, period };
}

interface ClockParts {
  hh: string;
  mm: string;
  ss: string;
  period?: 'AM' | 'PM';
}

function getCurrentClockParts(date: Date, is24Hour: boolean): ClockParts {
  const h24 = date.getHours();
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  if (is24Hour) {
    return { hh: String(h24).padStart(2, '0'), mm, ss };
  }
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return { hh: String(h12).padStart(2, '0'), mm, ss, period };
}

const FixedLiveClock: React.FC<{
  parts: ClockParts;
  primaryHex: string;
  size: 'lg' | 'md';
}> = ({ parts, primaryHex, size }) => {
  const mainTextCls =
    size === 'lg'
      ? 'font-clock text-3xl sm:text-5xl font-extrabold text-white leading-none inline-flex items-center shrink-0'
      : 'font-clock text-2xl sm:text-3xl font-extrabold text-white leading-none inline-flex items-center shrink-0';
  const periodCls =
    size === 'lg'
      ? 'font-clock text-base sm:text-xl font-bold leading-none w-[2.15em] text-left shrink-0'
      : 'font-clock text-sm sm:text-base font-bold leading-none w-[2.15em] text-left shrink-0';
  const shadow =
    size === 'lg' ? `0 0 24px ${primaryHex}88` : `0 0 18px ${primaryHex}88`;

  return (
    <div className="inline-flex items-baseline gap-1.5 select-none whitespace-nowrap shrink-0">
      <span className={mainTextCls} style={{ textShadow: shadow }}>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.hh[0]}</span>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.hh[1]}</span>
        <span className="inline-flex justify-center w-[0.34em] shrink-0">:</span>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.mm[0]}</span>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.mm[1]}</span>
        <span className="inline-flex justify-center w-[0.34em] shrink-0">:</span>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.ss[0]}</span>
        <span className="inline-flex justify-center w-[0.82em] shrink-0">{parts.ss[1]}</span>
      </span>
      {parts.period && (
        <span className={periodCls} style={{ color: primaryHex }}>
          {parts.period}
        </span>
      )}
    </div>
  );
};

export const AlarmsView: React.FC<AlarmsViewProps> = ({
  now,
  alarms,
  is24Hour,
  palette,
  buttonSound,
  modalPortal,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onBackToClock,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const [modalOpen, setModalOpen] = useState(false);
  const [timeInput, setTimeInput] = useState('07:00');
  const [labelInput, setLabelInput] = useState('Thức dậy');
  const [daysInput, setDaysInput] = useState<number[]>([1, 2, 3, 4, 5]);
  const [soundInput, setSoundInput] = useState<AlarmSoundId>('outrun');

  // X55 focus states for list cards (action: 0=preview, 1=toggle, 2=delete)
  const [focusedAlarmIdx, setFocusedAlarmIdx] = useState(0);
  const [focusedAction, setFocusedAction] = useState<0 | 1 | 2>(1);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const soundItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // X55 focus states for Create Modal (row: 0=hour, 1=min, 2=label, 3=days, 4=sound, 5=save/cancel)
  const [modalRow, setModalRow] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [focusedDayIdx, setFocusedDayIdx] = useState(1);
  const [focusedModalBtn, setFocusedModalBtn] = useState<0 | 1>(0); // 0=Save, 1=Cancel

  useEffect(() => {
    if (alarms.length === 0) {
      setFocusedAlarmIdx(0);
    } else if (focusedAlarmIdx >= alarms.length) {
      setFocusedAlarmIdx(alarms.length - 1);
    }
  }, [alarms.length, focusedAlarmIdx]);

  useEffect(() => {
    const current = alarms[focusedAlarmIdx];
    if (current) {
      cardRefs.current[current.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focusedAlarmIdx, alarms]);

  // Auto-scroll selected sound item into view inside Create Modal when navigating via X55 buttons
  useEffect(() => {
    if (!modalOpen) return;
    soundItemRefs.current[soundInput]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [modalOpen, modalRow, soundInput]);

  const toggleDay = (dayIdx: number) => {
    if (buttonSound) synthAudio.playUiTick();
    setDaysInput((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const commitNewAlarm = () => {
    if (buttonSound) synthAudio.playUiTick();
    onAddAlarm({
      time: timeInput,
      label: labelInput.trim() || 'Báo thức',
      enabled: true,
      days: daysInput,
      sound: soundInput,
    });
    setModalOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    commitNewAlarm();
  };

  const openCreateModal = () => {
    if (buttonSound) synthAudio.playUiTick();
    setModalRow(0);
    setFocusedModalBtn(0);
    setModalOpen(true);
  };

  const adjustTimePart = (part: 'hour' | 'minute', delta: number) => {
    if (buttonSound) synthAudio.playUiTick();
    const [hStr, mStr] = timeInput.split(':');
    let h = Number(hStr) || 0;
    let m = Number(mStr) || 0;
    if (part === 'hour') {
      h = (h + delta + 24) % 24;
    } else {
      m = (m + delta + 60) % 60;
    }
    setTimeInput(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  const x55HandlerRef = useRef<(btn: X55Button) => boolean>(() => false);
  x55HandlerRef.current = (btn: X55Button): boolean => {
    if (modalOpen) {
      if (btn === 'B') {
        if (buttonSound) synthAudio.playUiTick();
        setModalOpen(false);
        return true;
      }
      if (btn === 'START') {
        commitNewAlarm();
        return true;
      }
      if (btn === 'SELECT') return false;

      if (btn === 'UP' || btn === 'DOWN') {
        if (buttonSound) synthAudio.playUiTick();
        const delta = btn === 'UP' ? -1 : 1;
        setModalRow((r) => (((r + delta + 6) % 6) as 0 | 1 | 2 | 3 | 4 | 5));
        return true;
      }

      if (btn === 'LEFT' || btn === 'RIGHT') {
        const delta = btn === 'RIGHT' ? 1 : -1;
        if (modalRow === 0) {
          adjustTimePart('hour', delta);
        } else if (modalRow === 1) {
          adjustTimePart('minute', delta);
        } else if (modalRow === 2) {
          if (buttonSound) synthAudio.playUiTick();
          const idx = PRESET_LABELS.indexOf(labelInput);
          const nextIdx = idx === -1 ? 0 : (idx + delta + PRESET_LABELS.length) % PRESET_LABELS.length;
          setLabelInput(PRESET_LABELS[nextIdx]);
        } else if (modalRow === 3) {
          if (buttonSound) synthAudio.playUiTick();
          setFocusedDayIdx((d) => (d + delta + 7) % 7);
        } else if (modalRow === 4) {
          const idx = ALARM_SOUND_OPTIONS.findIndex((o) => o.id === soundInput);
          const next = ALARM_SOUND_OPTIONS[(idx + delta + ALARM_SOUND_OPTIONS.length) % ALARM_SOUND_OPTIONS.length];
          setSoundInput(next.id);
          synthAudio.playSinglePhrase(next.id);
        } else if (modalRow === 5) {
          if (buttonSound) synthAudio.playUiTick();
          setFocusedModalBtn((b) => (b === 0 ? 1 : 0));
        }
        return true;
      }

      if (btn === 'A') {
        if (modalRow === 3) {
          toggleDay(focusedDayIdx);
        } else if (modalRow === 4) {
          synthAudio.playSinglePhrase(soundInput);
        } else if (modalRow === 5) {
          if (focusedModalBtn === 0) commitNewAlarm();
          else {
            if (buttonSound) synthAudio.playUiTick();
            setModalOpen(false);
          }
        } else {
          if (buttonSound) synthAudio.playUiTick();
          setModalRow((r) => (r < 5 ? ((r + 1) as 0 | 1 | 2 | 3 | 4 | 5) : r));
        }
        return true;
      }
      return true;
    }

    // List mode
    if (btn === 'B' && onBackToClock) {
      if (buttonSound) synthAudio.playUiTick();
      onBackToClock();
      return true;
    }
    if (btn === 'X') {
      openCreateModal();
      return true;
    }

    if (alarms.length === 0) {
      if (btn === 'A') {
        openCreateModal();
        return true;
      }
      return false;
    }

    if (btn === 'UP' || btn === 'DOWN') {
      if (buttonSound) synthAudio.playUiTick();
      const delta = btn === 'UP' ? -1 : 1;
      setFocusedAlarmIdx((i) => (i + delta + alarms.length) % alarms.length);
      return true;
    }

    if (btn === 'LEFT' || btn === 'RIGHT') {
      if (buttonSound) synthAudio.playUiTick();
      const delta = btn === 'RIGHT' ? 1 : -1;
      setFocusedAction((a) => (((a + delta + 3) % 3) as 0 | 1 | 2));
      return true;
    }

    if (btn === 'A') {
      const target = alarms[focusedAlarmIdx];
      if (!target) return true;
      if (focusedAction === 0) {
        synthAudio.playSinglePhrase(target.sound);
      } else if (focusedAction === 1) {
        if (buttonSound) synthAudio.playUiTick();
        onToggleAlarm(target.id);
      } else {
        if (buttonSound) synthAudio.playUiTick();
        onDeleteAlarm(target.id);
      }
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (!onRegisterX55) return;
    onRegisterX55((btn) => x55HandlerRef.current(btn));
    return () => onRegisterX55(null);
  }, [onRegisterX55]);

  const liveClock = getCurrentClockParts(now, is24Hour);

  const modalContent = (
    <AnimatePresence>
      {modalOpen && (
        <motion.div
          key="alarm-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setModalOpen(false)}
          className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/38 backdrop-blur-[2px]"
        >
          <motion.form
            key="alarm-modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="w-full max-w-lg max-h-[92%] overflow-y-auto neon-scroll rounded-2xl bg-[#08113d]/48 p-5 shadow-[0_16px_48px_rgba(2,5,21,0.6),inset_0_1px_0_rgba(255,255,255,0.1)] space-y-4 backdrop-blur-[10px]"
            style={{ border: `1px solid ${theme.primaryHex}55` }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-indigo-300/18 pb-2.5">
              <h3 className="text-lg font-bold text-white whitespace-nowrap">Tạo báo thức mới</h3>
              <div className="flex items-center gap-2.5 shrink-0">
                <FixedLiveClock parts={liveClock} primaryHex={theme.primaryHex} size="md" />
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-indigo-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-indigo-200 mb-1.5 whitespace-nowrap truncate">
                  Giờ báo thức (←→ chỉnh)
                </label>
                <div className="flex items-center gap-2">
                  {/* Hour Stepper Box */}
                  <div
                    onClick={() => setModalRow(0)}
                    style={
                      modalRow === 0
                        ? { borderColor: theme.primaryHex, boxShadow: `0 0 14px ${theme.primaryHex}55` }
                        : undefined
                    }
                    className="flex-1 flex items-center justify-between px-2.5 h-[50px] rounded-xl bg-[#0b164d]/36 backdrop-blur-[4px] border border-indigo-300/24 cursor-pointer"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustTimePart('hour', -1);
                      }}
                      className="p-1 text-indigo-300 hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-clock text-xl font-bold text-white">
                      {timeInput.split(':')[0]}h
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustTimePart('hour', 1);
                      }}
                      className="p-1 text-indigo-300 hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Minute Stepper Box */}
                  <div
                    onClick={() => setModalRow(1)}
                    style={
                      modalRow === 1
                        ? { borderColor: theme.primaryHex, boxShadow: `0 0 14px ${theme.primaryHex}55` }
                        : undefined
                    }
                    className="flex-1 flex items-center justify-between px-2.5 h-[50px] rounded-xl bg-[#0b164d]/36 backdrop-blur-[4px] border border-indigo-300/24 cursor-pointer"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustTimePart('minute', -1);
                      }}
                      className="p-1 text-indigo-300 hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-clock text-xl font-bold text-white">
                      {timeInput.split(':')[1]}p
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustTimePart('minute', 1);
                      }}
                      className="p-1 text-indigo-300 hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-indigo-200 mb-1.5 whitespace-nowrap truncate">
                  Nhãn nhắc nhở (←→ đổi mẫu)
                </label>
                <div
                  onClick={() => setModalRow(2)}
                  style={
                    modalRow === 2
                      ? { borderColor: theme.primaryHex, boxShadow: `0 0 14px ${theme.primaryHex}55` }
                      : undefined
                  }
                  className="flex items-center h-[50px] px-2 rounded-xl bg-[#0b164d]/36 backdrop-blur-[4px] border border-indigo-300/24"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const idx = PRESET_LABELS.indexOf(labelInput);
                      setLabelInput(PRESET_LABELS[(idx - 1 + PRESET_LABELS.length) % PRESET_LABELS.length]);
                    }}
                    className="p-1 text-indigo-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    onFocus={() => setModalRow(2)}
                    maxLength={32}
                    placeholder="Ví dụ: Thức dậy..."
                    className="w-full px-1.5 bg-transparent text-sm text-white text-center font-medium focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const idx = PRESET_LABELS.indexOf(labelInput);
                      setLabelInput(PRESET_LABELS[(idx + 1) % PRESET_LABELS.length]);
                    }}
                    className="p-1 text-indigo-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-indigo-200 mb-1.5">
                Ngày lặp lại {modalRow === 3 && <span style={{ color: theme.accentHex }}>· [A] bật/tắt ngày</span>}
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_LABELS.map((label, idx) => {
                  const selected = daysInput.includes(idx);
                  const dayFocused = modalRow === 3 && focusedDayIdx === idx;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setModalRow(3);
                        setFocusedDayIdx(idx);
                        toggleDay(idx);
                      }}
                      style={{
                        ...(selected
                          ? {
                              backgroundColor: `${theme.primaryHex}44`,
                              borderColor: `${theme.primaryHex}aa`,
                              color: '#ffffff',
                            }
                          : {}),
                        ...(dayFocused
                          ? {
                              outline: `2px solid ${theme.accentHex}`,
                              outlineOffset: '1px',
                            }
                          : {}),
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer backdrop-blur-[4px] ${
                        selected
                          ? ''
                          : 'bg-[#0b164d]/32 text-indigo-100/85 border-indigo-300/20 hover:border-indigo-200/40'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-indigo-200 mb-1.5">
                Âm thanh thông báo {modalRow === 4 && <span style={{ color: theme.accentHex }}>· ←→ đổi & nghe</span>}
              </label>
              <div
                style={
                  modalRow === 4
                    ? { borderColor: `${theme.primaryHex}88`, boxShadow: `0 0 14px ${theme.primaryHex}33` }
                    : undefined
                }
                className="space-y-1.5 max-h-[194px] overflow-y-auto neon-scroll rounded-xl border border-indigo-300/18 bg-[#070f36]/25 p-1.5"
              >
                {ALARM_SOUND_OPTIONS.map((opt) => {
                  const active = soundInput === opt.id;
                  return (
                    <div
                      key={opt.id}
                      ref={(el) => {
                        soundItemRefs.current[opt.id] = el;
                      }}
                      onClick={() => {
                        setModalRow(4);
                        setSoundInput(opt.id);
                        synthAudio.playSinglePhrase(opt.id);
                      }}
                      style={
                        active
                          ? {
                              backgroundColor: `${theme.primaryHex}33`,
                              borderColor: `${theme.primaryHex}b3`,
                              boxShadow: `0 0 18px ${theme.primaryHex}33`,
                            }
                          : undefined
                      }
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer transition-all backdrop-blur-[4px] ${
                        active
                          ? 'text-white'
                          : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:border-indigo-200/38 hover:bg-[#132370]/46'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: active ? theme.primaryHex : 'rgba(129,140,248,0.35)',
                            boxShadow: active ? `0 0 10px ${theme.primaryHex}` : 'none',
                          }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">{opt.name}</div>
                          <div className="text-xs text-indigo-200/70 truncate">{opt.description}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          synthAudio.playSinglePhrase(opt.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0b164d]/45 border border-indigo-300/24 hover:border-indigo-200/45 text-xs font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 shrink-0 ml-2 cursor-pointer transition-colors backdrop-blur-[4px]"
                      >
                        <Volume2 className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                        <span>Nghe thử</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="text-[11px] text-indigo-200/70">[START] Lưu nhanh · [B] Hủy</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={
                    modalRow === 5 && focusedModalBtn === 1
                      ? { outline: `2px solid ${theme.accentHex}`, outlineOffset: '1px' }
                      : undefined
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl text-sm text-indigo-200 hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer backdrop-blur-[7px]"
                  style={{
                    background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
                    border: `1px solid ${theme.primaryHex}b5`,
                    boxShadow: `0 0 18px ${theme.primaryHex}38, inset 0 1px 0 rgba(255,255,255,0.2)`,
                    ...(modalRow === 5 && focusedModalBtn === 0
                      ? { outline: `2px solid ${theme.accentHex}`, outlineOffset: '2px' }
                      : {}),
                  }}
                >
                  Lưu báo thức [A]
                </button>
              </div>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 flex flex-col items-center">
      <div className="w-full flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-wide">Báo thức</h2>
          <p className="text-xs sm:text-sm text-indigo-200/75 truncate">
            Âm thanh tổng hợp thập niên 80 · Tùy chỉnh lịch lặp lại
          </p>
        </div>

        <FixedLiveClock parts={liveClock} primaryHex={theme.primaryHex} size="lg" />

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-sm sm:text-base text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-[7px]"
          style={{
            background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
            border: `1px solid ${theme.primaryHex}b5`,
            boxShadow: `0 0 22px ${theme.primaryHex}3a, inset 0 1px 0 rgba(255,255,255,0.22)`,
          }}
        >
          <Plus className="w-4 h-4" />
          <span>Thêm báo thức</span>
          <span className="font-clock text-[10px] opacity-75">[X]</span>
        </button>
      </div>

      {/* Alarms List — Uniform translucent glass cards */}
      {alarms.length === 0 ? (
        <div className="w-full py-16 rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] shadow-[0_8px_24px_rgba(2,5,21,0.36),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col items-center justify-center text-center">
          <Bell className="w-10 h-10 mb-3 opacity-70" style={{ color: theme.primaryHex }} />
          <p className="text-indigo-100 font-medium text-lg">Chưa có báo thức nào</p>
          <p className="text-sm text-indigo-200/70 mt-1">Nhấn "Thêm báo thức" để tạo lịch hẹn mới</p>
        </div>
      ) : (
        <div className="w-full max-h-[380px] overflow-y-auto neon-scroll grid grid-cols-1 md:grid-cols-2 gap-3.5 pr-1 p-1">
          {alarms.map((alarm, idx) => {
            const { time, period } = formatDisplayTime(alarm.time, is24Hour);
            const soundMeta = ALARM_SOUND_OPTIONS.find((s) => s.id === alarm.sound);
            const isCardFocused = idx === focusedAlarmIdx;
            const dayText =
              alarm.days.length === 0
                ? 'Một lần'
                : alarm.days.length === 7
                ? 'Hàng ngày'
                : alarm.days.map((d) => DAY_LABELS[d]).join(', ');

            return (
              <div
                key={alarm.id}
                ref={(el) => {
                  cardRefs.current[alarm.id] = el;
                }}
                onClick={() => setFocusedAlarmIdx(idx)}
                style={{
                  ...(alarm.enabled
                    ? {
                        borderColor: `${theme.primaryHex}88`,
                        boxShadow: `0 8px 24px rgba(2,5,21,0.36), 0 0 20px ${theme.primaryHex}18, inset 0 1px 0 rgba(255,255,255,0.1)`,
                      }
                    : {}),
                  ...(isCardFocused
                    ? {
                        borderColor: `${theme.accentHex}cc`,
                        boxShadow: `0 8px 24px rgba(2,5,21,0.42), 0 0 22px ${theme.accentHex}2a, inset 0 1px 0 rgba(255,255,255,0.16)`,
                      }
                    : {}),
                }}
                className={`flex items-center justify-between gap-4 px-5 py-4 rounded-2xl border backdrop-blur-[7px] transition-all bg-[#0a1445]/34 ${
                  alarm.enabled || isCardFocused
                    ? ''
                    : 'border-indigo-300/22 shadow-[0_8px_24px_rgba(2,5,21,0.34),inset_0_1px_0_rgba(255,255,255,0.08)]'
                }`}
              >
                <div className={`min-w-0 transition-opacity ${alarm.enabled ? 'opacity-100' : 'opacity-65'}`}>
                  <div className="flex items-baseline gap-2">
                    <span className="font-clock text-3xl sm:text-4xl font-extrabold text-white">
                      {time}
                    </span>
                    {period && (
                      <span className="font-clock text-sm font-semibold" style={{ color: theme.primaryHex }}>
                        {period}
                      </span>
                    )}
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-indigo-100 truncate mt-1">
                    {alarm.label}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-indigo-200/75">
                    <span>{dayText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{soundMeta?.name ?? alarm.sound}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => synthAudio.playSinglePhrase(alarm.sound)}
                    aria-label="Nghe thử chuông"
                    title="Nghe thử"
                    style={
                      isCardFocused && focusedAction === 0
                        ? { outline: `2px solid ${theme.accentHex}`, outlineOffset: '2px' }
                        : undefined
                    }
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#0b164d]/38 hover:bg-[#132370]/50 border border-indigo-300/22 text-indigo-200 hover:text-white transition-colors cursor-pointer backdrop-blur-[4px]"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (buttonSound) synthAudio.playUiTick();
                      onToggleAlarm(alarm.id);
                    }}
                    role="switch"
                    aria-checked={alarm.enabled}
                    aria-label={`Bật hoặc tắt báo thức ${alarm.label}`}
                    style={{
                      ...(alarm.enabled ? { backgroundColor: `${theme.primaryHex}cc` } : {}),
                      ...(isCardFocused && focusedAction === 1
                        ? { outline: `2px solid ${theme.accentHex}`, outlineOffset: '2px' }
                        : {}),
                    }}
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                      alarm.enabled
                        ? 'justify-end'
                        : 'bg-[#0b164d]/45 backdrop-blur-[4px] border border-indigo-300/28 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (buttonSound) synthAudio.playUiTick();
                      onDeleteAlarm(alarm.id);
                    }}
                    aria-label="Xóa báo thức"
                    style={
                      isCardFocused && focusedAction === 2
                        ? { outline: `2px solid ${theme.accentHex}`, outlineOffset: '2px' }
                        : undefined
                    }
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-indigo-300/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalPortal ? createPortal(modalContent, modalPortal) : modalContent}
    </div>
  );
};
