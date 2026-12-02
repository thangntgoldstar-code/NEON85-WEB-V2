import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { NeonPalette, X55Button } from '../types/clock';
import { getVietnameseLunarDate, VietnameseLunarDate } from '../utils/lunarCalendar';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface CalendarViewProps {
  now: Date;
  is24Hour: boolean;
  showSeconds: boolean;
  palette: NeonPalette;
  buttonSound: boolean;
  onBackToClock: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const VIETNAMESE_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

interface CalendarCell {
  date: Date;
  inCurrentMonth: boolean;
  lunar: VietnameseLunarDate;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  now,
  is24Hour,
  showSeconds,
  palette,
  buttonSound,
  onBackToClock,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);

  const [selectedDate, setSelectedDate] = useState<Date>(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate())
  );
  const [viewYear, setViewYear] = useState<number>(() => now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => now.getMonth()); // 0..11

  const today = useMemo(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [now.getFullYear(), now.getMonth(), now.getDate()]
  );

  const jumpToToday = useCallback(() => {
    if (buttonSound) synthAudio.playUiTick();
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    setSelectedDate(d);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [today, buttonSound]);

  const shiftMonth = useCallback(
    (delta: number) => {
      if (buttonSound) synthAudio.playUiTick();
      const target = new Date(viewYear, viewMonth + delta, 1);
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
      const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      setSelectedDate((prev) => new Date(target.getFullYear(), target.getMonth(), Math.min(prev.getDate(), maxDay)));
    },
    [viewYear, viewMonth, buttonSound]
  );

  const shiftSelectedDay = useCallback(
    (deltaDays: number) => {
      if (buttonSound) synthAudio.playUiTick();
      setSelectedDate((prev) => {
        const next = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + deltaDays);
        setViewYear(next.getFullYear());
        setViewMonth(next.getMonth());
        return next;
      });
    },
    [buttonSound]
  );

  // Full Powkiddy X55 hardware D-Pad & button navigation
  useEffect(() => {
    if (!onRegisterX55) return;
    const handler = (btn: X55Button): boolean => {
      if (btn === 'LEFT') {
        shiftSelectedDay(-1);
        return true;
      }
      if (btn === 'RIGHT') {
        shiftSelectedDay(1);
        return true;
      }
      if (btn === 'UP') {
        shiftSelectedDay(-7);
        return true;
      }
      if (btn === 'DOWN') {
        shiftSelectedDay(7);
        return true;
      }
      if (btn === 'X') {
        shiftMonth(1);
        return true;
      }
      if (btn === 'Y' || btn === 'A') {
        jumpToToday();
        return true;
      }
      if (btn === 'B') {
        if (buttonSound) synthAudio.playUiTick();
        onBackToClock();
        return true;
      }
      return false;
    };
    onRegisterX55(handler);
    return () => onRegisterX55(null);
  }, [onRegisterX55, shiftSelectedDay, shiftMonth, jumpToToday, onBackToClock, buttonSound]);

  // Build 42-cell Monday-first calendar grid
  const monthGrid = useMemo<CalendarCell[]>(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const mondayIdx = (firstOfMonth.getDay() + 6) % 7; // 0 = Mon ... 6 = Sun
    const gridStart = new Date(viewYear, viewMonth, 1 - mondayIdx);

    const cells: CalendarCell[] = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const lunar = getVietnameseLunarDate(
        cellDate.getDate(),
        cellDate.getMonth() + 1,
        cellDate.getFullYear()
      );
      cells.push({
        date: cellDate,
        inCurrentMonth: cellDate.getMonth() === viewMonth && cellDate.getFullYear() === viewYear,
        lunar,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedLunar = useMemo(
    () =>
      getVietnameseLunarDate(
        selectedDate.getDate(),
        selectedDate.getMonth() + 1,
        selectedDate.getFullYear()
      ),
    [selectedDate]
  );

  // Small live digital clock formatting
  const hours24 = now.getHours();
  const displayHours = is24Hour ? hours24 : hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hh = String(displayHours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  const selectedDayStr = String(selectedDate.getDate()).padStart(2, '0');
  const selectedMonthStr = String(selectedDate.getMonth() + 1).padStart(2, '0');
  const selectedYear = selectedDate.getFullYear();
  const selectedWeekday = VIETNAMESE_WEEKDAYS[selectedDate.getDay()];
  const isViewingToday = isSameDay(selectedDate, today);

  return (
    <div className="w-full h-full flex flex-col justify-between px-4 sm:px-8 pt-1 pb-2 overflow-hidden select-none">
      {/* Top Strip: Compact Digital Clock + Navigation Hint */}
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-1 shrink-0">
            <span
              className="font-clock text-2xl sm:text-3xl font-extrabold text-white tracking-normal inline-flex items-center"
              style={{ textShadow: `0 0 18px ${theme.primaryHex}88` }}
            >
              <span className="inline-flex justify-center w-[0.76em] shrink-0">{hh[0]}</span>
              <span className="inline-flex justify-center w-[0.76em] shrink-0">{hh[1]}</span>
              <span className="inline-flex justify-center w-[0.34em] shrink-0">:</span>
              <span className="inline-flex justify-center w-[0.76em] shrink-0">{mm[0]}</span>
              <span className="inline-flex justify-center w-[0.76em] shrink-0">{mm[1]}</span>
            </span>
            {showSeconds && (
              <span
                className="font-clock text-sm sm:text-base font-bold inline-flex items-center"
                style={{ color: theme.accentHex }}
              >
                <span className="inline-flex justify-center w-[0.3em] shrink-0">:</span>
                <span className="inline-flex justify-center w-[0.76em] shrink-0">{ss[0]}</span>
                <span className="inline-flex justify-center w-[0.76em] shrink-0">{ss[1]}</span>
              </span>
            )}
            {!is24Hour && (
              <span
                className="font-clock text-xs font-bold tracking-widest ml-1 w-[2.2em] text-left shrink-0"
                style={{ color: theme.secondaryHex }}
              >
                {ampm}
              </span>
            )}
          </div>
          <span className="text-indigo-200/40 hidden sm:inline shrink-0">·</span>
          <span className="text-xs sm:text-sm font-medium text-indigo-100/80 hidden sm:inline whitespace-nowrap">
            Lịch Vạn Niên Âm · Dương Việt Nam
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isViewingToday && (
            <button
              type="button"
              onClick={jumpToToday}
              style={{
                background: `linear-gradient(135deg, ${theme.primaryHex}38, ${theme.secondaryHex}30)`,
                borderColor: `${theme.primaryHex}88`,
              }}
              className="min-h-[34px] px-3 rounded-xl border text-xs font-semibold text-white flex items-center gap-1.5 backdrop-blur-[6px] cursor-pointer hover:brightness-110 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hôm nay [Y]</span>
            </button>
          )}
          <span className="text-[11px] text-indigo-200/70 hidden md:inline">
            D-Pad chọn ngày · X sang tháng · Y hôm nay
          </span>
        </div>
      </div>

      {/* Main Full-Screen Split: Left Monthly Solar+Lunar Grid | Right Borderless Large Day Sheet */}
      <div className="w-full max-w-6xl mx-auto flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center py-2">
        {/* LEFT COLUMN: Monthly Calendar Grid */}
        <div
          className="lg:col-span-7 h-full max-h-[455px] flex flex-col rounded-2xl bg-[#0a1445]/30 border border-indigo-300/20 backdrop-blur-[7px] p-3.5 sm:p-4 shadow-[0_12px_36px_rgba(2,5,21,0.36),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          {/* Month Switcher Header */}
          <div className="flex items-center justify-between mb-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4" style={{ color: theme.primaryHex }} />
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                Tháng {String(viewMonth + 1).padStart(2, '0')} · {viewYear}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Tháng trước"
                className="min-h-[34px] min-w-[34px] rounded-xl bg-[#0b164d]/40 hover:bg-[#132370]/60 border border-indigo-300/22 flex items-center justify-center text-indigo-100 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Tháng sau"
                className="min-h-[34px] min-w-[34px] rounded-xl bg-[#0b164d]/40 hover:bg-[#132370]/60 border border-indigo-300/22 flex items-center justify-center text-indigo-100 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5 shrink-0">
            {WEEKDAY_HEADERS.map((wd, idx) => (
              <div
                key={wd}
                className="text-center text-[11px] font-bold tracking-wider py-1"
                style={{
                  color: idx >= 5 ? theme.primaryHex : 'rgba(224, 231, 255, 0.72)',
                }}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* 6x7 Day Cells */}
          <div className="grid grid-cols-7 grid-rows-6 gap-1 flex-1 min-h-0">
            {monthGrid.map((cell) => {
              const isSelected = isSameDay(cell.date, selectedDate);
              const isToday = isSameDay(cell.date, today);
              const dayOfWeek = cell.date.getDay();
              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
              const isLunarSpecial = cell.lunar.day === 1 || cell.lunar.day === 15;
              const lunarText =
                cell.lunar.day === 1
                  ? `${cell.lunar.day}/${cell.lunar.month}${cell.lunar.isLeap ? 'N' : ''}`
                  : String(cell.lunar.day);

              return (
                <button
                  key={cell.date.toISOString()}
                  type="button"
                  onClick={() => {
                    if (buttonSound) synthAudio.playUiTick();
                    setSelectedDate(cell.date);
                    setViewYear(cell.date.getFullYear());
                    setViewMonth(cell.date.getMonth());
                  }}
                  style={
                    isSelected
                      ? {
                          background: `linear-gradient(135deg, ${theme.primaryHex}45, ${theme.secondaryHex}35)`,
                          borderColor: `${theme.primaryHex}cc`,
                          boxShadow: `0 0 16px ${theme.primaryHex}38`,
                        }
                      : isToday
                      ? {
                          borderColor: `${theme.accentHex}88`,
                          backgroundColor: `${theme.accentHex}1c`,
                        }
                      : undefined
                  }
                  className={`relative rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer px-1 ${
                    isSelected
                      ? 'text-white'
                      : isToday
                      ? 'text-white'
                      : cell.inCurrentMonth
                      ? 'bg-[#0b164d]/24 border-indigo-300/12 hover:bg-[#132370]/40 hover:border-indigo-300/32 text-white'
                      : 'bg-transparent border-transparent text-indigo-200/32 hover:bg-[#0b164d]/20'
                  }`}
                >
                  <span
                    className={`font-clock text-sm sm:text-base font-bold leading-none tabular-nums ${
                      !cell.inCurrentMonth
                        ? 'opacity-45'
                        : isWeekend && !isSelected
                        ? 'text-rose-200'
                        : ''
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  <span
                    className="text-[9.5px] sm:text-[10px] leading-none mt-1 font-medium tabular-nums"
                    style={{
                      color: !cell.inCurrentMonth
                        ? 'rgba(199, 210, 254, 0.32)'
                        : isLunarSpecial
                        ? theme.accentHex
                        : cell.lunar.holidayLabel
                        ? theme.primaryHex
                        : 'rgba(224, 231, 255, 0.64)',
                    }}
                  >
                    {lunarText}
                  </span>

                  {isToday && (
                    <span
                      className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: theme.accentHex }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Large Borderless Day Sheet (Không có khung viền bao quanh) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center text-center px-2 py-2">
          <div
            className="font-clock text-sm sm:text-base font-bold tracking-[0.26em] uppercase"
            style={{
              color: theme.accentHex,
              textShadow: `0 0 18px ${theme.accentHex}99`,
            }}
          >
            {selectedWeekday}
          </div>

          <div
            className="font-clock font-black leading-none text-white my-1 tabular-nums"
            style={{
              fontSize: 'clamp(5.4rem, min(14cqw, 26cqh), 9.6rem)',
              textShadow: `0 6px 34px rgba(2,5,21,0.55), 0 0 42px ${theme.primaryHex}66`,
            }}
          >
            {selectedDayStr}
          </div>

          <div
            className="text-xl sm:text-2xl font-bold text-white tracking-wide"
            style={{ textShadow: '0 2px 14px rgba(2,5,21,0.5)' }}
          >
            Tháng {selectedMonthStr} · {selectedYear}
          </div>

          {/* Delicate borderless divider */}
          <div
            className="my-4 h-[1.5px] w-56 sm:w-72"
            style={{
              background: `linear-gradient(90deg, transparent, ${theme.primaryHex}cc, ${theme.accentHex}cc, transparent)`,
            }}
          />

          {/* Vietnamese Lunar Calendar Details (Borderless floating typography) */}
          <div className="space-y-1.5 max-w-sm" style={{ textShadow: '0 2px 12px rgba(2,5,21,0.62)' }}>
            <div className="text-base sm:text-lg font-bold text-white">
              Âm lịch: Ngày{' '}
              <span style={{ color: theme.primaryHex }}>{selectedLunar.day}</span> tháng{' '}
              <span style={{ color: theme.primaryHex }}>
                {selectedLunar.month}
                {selectedLunar.isLeap ? ' (Nhuận)' : ''}
              </span>
              <span className="text-sm font-medium text-indigo-100/75 ml-1.5">
                ({selectedLunar.monthLength === 30 ? 'Đủ' : 'Thiếu'})
              </span>
            </div>

            <div className="text-sm font-medium text-indigo-100/90">
              Năm {selectedLunar.canChiYear} · Tháng {selectedLunar.canChiMonth} · Ngày{' '}
              {selectedLunar.canChiDay}
            </div>

            <div className="text-xs sm:text-sm text-indigo-200/80">
              Tiết {selectedLunar.tietKhi}
              {selectedLunar.holidayLabel ? ` · ${selectedLunar.holidayLabel}` : ''}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
