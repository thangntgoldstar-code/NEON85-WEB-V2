import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ClockStyle, NeonPalette } from '../types/clock';
import { usePaletteTheme } from '../utils/smoothTheme';

interface ClockFacesProps {
  now: Date;
  styleMode: ClockStyle;
  is24Hour: boolean;
  showSeconds: boolean;
  ecoMode: boolean;
  palette: NeonPalette;
}

const VIETNAMESE_DAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

const SHORT_VN_DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function formatDateVietnamese(date: Date): string {
  const dayName = VIETNAMESE_DAYS[date.getDay()];
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${dayName}, ${day} Tháng ${month}, ${year}`;
}

/* ============================================================================
   1. Animated Neon Digit (for Digital Neon Face)
============================================================================ */
const AnimatedDigit = React.memo<{
  char: string;
  ecoMode: boolean;
  textShadow: string;
  className?: string;
  gradient?: string;
}>(({ char, ecoMode, textShadow, className = '', gradient }) => (
  <span className={`relative inline-flex justify-center overflow-visible ${className}`}>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={char}
        initial={ecoMode ? { opacity: 0.7 } : { y: 18, opacity: 0, filter: 'blur(3px)' }}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        exit={ecoMode ? { opacity: 0 } : { y: -18, opacity: 0, filter: 'blur(3px)' }}
        transition={{ duration: ecoMode ? 0.12 : 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={`inline-block ${gradient ? 'bg-clip-text text-transparent' : ''}`}
        style={
          gradient
            ? {
                backgroundImage: gradient,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }
            : { textShadow }
        }
      >
        {char}
      </motion.span>
    </AnimatePresence>
  </span>
));

/* ============================================================================
   2. Precision Standard 7-Segment LCD / VFD Display (Mitered 45° corners, wide ratio!)
============================================================================ */
const SEGMENT_MAP: Record<string, [boolean, boolean, boolean, boolean, boolean, boolean, boolean]> = {
  '0': [true, true, true, true, true, true, false],
  '1': [false, true, true, false, false, false, false],
  '2': [true, true, false, true, true, false, true],
  '3': [true, true, true, true, false, false, true],
  '4': [false, true, true, false, false, true, true],
  '5': [true, false, true, true, false, true, true],
  '6': [true, false, true, true, true, true, true],
  '7': [true, true, true, false, false, false, false],
  '8': [true, true, true, true, true, true, true],
  '9': [true, true, true, true, false, true, true],
  '-': [false, false, false, false, false, false, true],
};

// Wide chunky LCD geometry in 100x106 box matching Orbitron character proportions, exact 45-degree mitered tips
const SEGMENT_POLYGONS = [
  '11.5,10.75 19.25,3 80.75,3 88.5,10.75 80.75,18.5 19.25,18.5',       // a - top
  '89.25,13.5 97,21.25 97,42.75 89.25,50.5 81.5,42.75 81.5,21.25',     // b - top right
  '89.25,55.5 97,63.25 97,84.75 89.25,92.5 81.5,84.75 81.5,63.25',     // c - bottom right
  '11.5,95.25 19.25,87.5 80.75,87.5 88.5,95.25 80.75,103 19.25,103',   // d - bottom
  '10.75,55.5 18.5,63.25 18.5,84.75 10.75,92.5 3,84.75 3,63.25',       // e - bottom left
  '10.75,13.5 18.5,21.25 18.5,42.75 10.75,50.5 3,42.75 3,21.25',       // f - top left
  '11.75,53 19.5,45.25 80.5,45.25 88.25,53 80.5,60.75 19.5,60.75',     // g - middle
];

const SevenSegmentDigit = React.memo<{
  char: string;
  color: string;
  ecoMode: boolean;
  className?: string;
}>(({ char, color, ecoMode, className = '' }) => {
  const active = SEGMENT_MAP[char] ?? [false, false, false, false, false, false, false];
  const filterId = React.useId();
  return (
    <svg viewBox="0 0 100 106" className={`overflow-visible shrink-0 ${className}`}>
      {!ecoMode && (
        <defs>
          <filter id={filterId} filterUnits="userSpaceOnUse" x="-26" y="-26" width="152" height="158">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4.1" result="outerGlow" />
            <feComponentTransfer in="outerGlow" result="softOuterGlow">
              <feFuncA type="linear" slope="0.52" />
            </feComponentTransfer>
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="innerGlow" />
            <feComponentTransfer in="innerGlow" result="softInnerGlow">
              <feFuncA type="linear" slope="0.64" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="softOuterGlow" />
              <feMergeNode in="softInnerGlow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      <g filter={ecoMode ? undefined : `url(#${filterId})`}>
        {SEGMENT_POLYGONS.map((points, idx) => {
          const isLit = active[idx];
          if (!isLit) return null;
          return (
            <polygon
              key={`lit-${idx}`}
              points={points}
              fill={color}
              className="transition-opacity duration-150 ease-out"
            />
          );
        })}
      </g>
      {SEGMENT_POLYGONS.map((points, idx) => {
        const isLit = active[idx];
        if (isLit) return null;
        return (
          <polygon
            key={`dim-${idx}`}
            points={points}
            fill={color}
            fillOpacity={0.09}
          />
        );
      })}
    </svg>
  );
});

/* ============================================================================
   3. 3D Split-Flap Calendar Clock Card
============================================================================ */
const FlipCard = React.memo<{
  value: string;
  label?: string;
  primaryHex: string;
  secondaryHex: string;
  ecoMode: boolean;
  size?: 'lg' | 'sm';
}>(({ value, label, primaryHex, secondaryHex, ecoMode, size = 'lg' }) => {
  const [curr, setCurr] = useState(value);
  const [prev, setPrev] = useState(value);
  const [flipKey, setFlipKey] = useState(0);
  const prevRef = useRef(value);

  useEffect(() => {
    if (value !== prevRef.current) {
      setPrev(prevRef.current);
      setCurr(value);
      setFlipKey((k) => k + 1);
      prevRef.current = value;
    }
  }, [value]);

  const cardSizeClass =
    size === 'lg'
      ? 'w-[clamp(9rem,27cqw,22rem)] h-[clamp(10rem,38cqh,24rem)] text-[clamp(5.2rem,20cqh,12.8rem)]'
      : 'w-[clamp(5.5rem,13cqw,9.8rem)] h-[clamp(6.4rem,20cqh,11.5rem)] text-[clamp(2.8rem,9.5cqh,5.6rem)]';

  const isFlipping = !ecoMode && flipKey > 0;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative rounded-2xl sm:rounded-3xl border border-indigo-400/35 bg-[#071036]/90 backdrop-blur-[4px] shadow-2xl select-none overflow-hidden ${cardSizeClass}`}
        style={{
          perspective: '900px',
          boxShadow: ecoMode
            ? '0 10px 25px rgba(0,0,0,0.6)'
            : `0 20px 50px rgba(0,0,0,0.75), 0 0 36px ${primaryHex}30`,
        }}
      >
        <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#0d184d] to-[#081036] flex items-end justify-center border-b border-black/75">
          <span
            className="font-clock font-extrabold leading-none translate-y-1/2 text-white"
            style={{ textShadow: ecoMode ? 'none' : `0 0 22px ${primaryHex}aa` }}
          >
            {curr}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#060c2b] to-[#0a1442] flex items-start justify-center">
          <span
            className="font-clock font-extrabold leading-none -translate-y-1/2 text-white"
            style={{ textShadow: ecoMode ? 'none' : `0 0 22px ${primaryHex}aa` }}
          >
            {isFlipping ? prev : curr}
          </span>
        </div>

        {isFlipping && (
          <div
            key={`top-${flipKey}`}
            className="flip-top-anim absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#0d184d] to-[#081036] flex items-end justify-center border-b border-black/75"
          >
            <span
              className="font-clock font-extrabold leading-none translate-y-1/2 text-white"
              style={{ textShadow: `0 0 22px ${primaryHex}aa` }}
            >
              {prev}
            </span>
          </div>
        )}

        {isFlipping && (
          <div
            key={`bot-${flipKey}`}
            className="flip-bottom-anim absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#060c2b] to-[#0a1442] flex items-start justify-center"
          >
            <span
              className="font-clock font-extrabold leading-none -translate-y-1/2 text-white"
              style={{ textShadow: `0 0 22px ${primaryHex}aa` }}
            >
              {curr}
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] bg-black/80 z-20 flex items-center justify-between px-2">
          <span className="w-1.5 h-3.5 rounded-sm bg-indigo-300/35" />
          <span className="w-1.5 h-3.5 rounded-sm bg-indigo-300/35" />
        </div>

        {label && (
          <span
            className="absolute top-2.5 left-3.5 z-20 font-clock text-[11px] sm:text-xs font-bold tracking-widest"
            style={{ color: secondaryHex }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
   4. 5x7 LED Dot Matrix Digit Font (No dark container box — open to night sky!)
============================================================================ */
const MATRIX_FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '00001', '00001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

const MATRIX_BIG_DOT_STYLE: React.CSSProperties = {
  width: 'clamp(10px, min(1.55cqw, 2.5cqh), 22px)',
  height: 'clamp(10px, min(1.55cqw, 2.5cqh), 22px)',
};
const MATRIX_BIG_GAP_STYLE: React.CSSProperties = {
  gap: 'clamp(4px, min(0.55cqw, 0.9cqh), 8px)',
};
const MATRIX_SEC_DOT_STYLE: React.CSSProperties = {
  width: 'clamp(6px, min(0.85cqw, 1.4cqh), 12px)',
  height: 'clamp(6px, min(0.85cqw, 1.4cqh), 12px)',
};
const MATRIX_SEC_GAP_STYLE: React.CSSProperties = {
  gap: 'clamp(3px, min(0.4cqw, 0.6cqh), 5px)',
};

const DotMatrixDigit = React.memo<{
  char: string;
  color: string;
  ecoMode: boolean;
  dotStyle?: React.CSSProperties;
  gapStyle?: React.CSSProperties;
}>(({ char, color, ecoMode, dotStyle, gapStyle }) => {
  const rows = MATRIX_FONT[char] ?? MATRIX_FONT['0'];
  return (
    <div className="grid grid-rows-7" style={gapStyle}>
      {rows.map((row, rIdx) => (
        <div key={rIdx} className="grid grid-cols-5" style={gapStyle}>
          {row.split('').map((bit, cIdx) => {
            const lit = bit === '1';
            return (
              <span
                key={cIdx}
                className="rounded-full transition-all duration-150"
                style={{
                  ...dotStyle,
                  backgroundColor: lit ? color : `${color}18`,
                  boxShadow: lit && !ecoMode ? `0 0 12px ${color}, 0 0 24px ${color}88` : 'none',
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
});

/* ============================================================================
   5. Falling Multi-Color Luminous Light Bars Digit
============================================================================ */
interface LightBarSpec {
  left: string;
  top: string;
  width: string;
  height: string;
  horiz: boolean;
  segIdx: number;
  subIdx: number;
}

const FALLING_BAR_SPECS: LightBarSpec[] = [
  // seg 0: Top horizontal (3 sleek parallel light bars)
  { segIdx: 0, subIdx: 0, left: '16%', top: '2%', width: '68%', height: '3.6%', horiz: true },
  { segIdx: 0, subIdx: 1, left: '19%', top: '6.6%', width: '62%', height: '3.6%', horiz: true },
  { segIdx: 0, subIdx: 2, left: '22%', top: '11.2%', width: '56%', height: '3.2%', horiz: true },
  // seg 1: Top-right vertical (3 sleek parallel light bars)
  { segIdx: 1, subIdx: 0, left: '89%', top: '10%', width: '5.2%', height: '36%', horiz: false },
  { segIdx: 1, subIdx: 1, left: '82%', top: '13%', width: '5.2%', height: '33%', horiz: false },
  { segIdx: 1, subIdx: 2, left: '75%', top: '16%', width: '4.6%', height: '29%', horiz: false },
  // seg 2: Bottom-right vertical
  { segIdx: 2, subIdx: 0, left: '89%', top: '54%', width: '5.2%', height: '36%', horiz: false },
  { segIdx: 2, subIdx: 1, left: '82%', top: '54%', width: '5.2%', height: '33%', horiz: false },
  { segIdx: 2, subIdx: 2, left: '75%', top: '55%', width: '4.6%', height: '29%', horiz: false },
  // seg 3: Bottom horizontal
  { segIdx: 3, subIdx: 0, left: '22%', top: '85.6%', width: '56%', height: '3.2%', horiz: true },
  { segIdx: 3, subIdx: 1, left: '19%', top: '89.8%', width: '62%', height: '3.6%', horiz: true },
  { segIdx: 3, subIdx: 2, left: '16%', top: '94.4%', width: '68%', height: '3.6%', horiz: true },
  // seg 4: Bottom-left vertical
  { segIdx: 4, subIdx: 0, left: '5.8%', top: '54%', width: '5.2%', height: '36%', horiz: false },
  { segIdx: 4, subIdx: 1, left: '12.8%', top: '54%', width: '5.2%', height: '33%', horiz: false },
  { segIdx: 4, subIdx: 2, left: '19.8%', top: '55%', width: '4.6%', height: '29%', horiz: false },
  // seg 5: Top-left vertical
  { segIdx: 5, subIdx: 0, left: '5.8%', top: '10%', width: '5.2%', height: '36%', horiz: false },
  { segIdx: 5, subIdx: 1, left: '12.8%', top: '13%', width: '5.2%', height: '33%', horiz: false },
  { segIdx: 5, subIdx: 2, left: '19.8%', top: '16%', width: '4.6%', height: '29%', horiz: false },
  // seg 6: Middle horizontal
  { segIdx: 6, subIdx: 0, left: '20%', top: '44.5%', width: '60%', height: '3.2%', horiz: true },
  { segIdx: 6, subIdx: 1, left: '17%', top: '48.4%', width: '66%', height: '3.6%', horiz: true },
  { segIdx: 6, subIdx: 2, left: '20%', top: '52.6%', width: '60%', height: '3.2%', horiz: true },
];

const FALLING_BAR_PALETTE = [
  '#38bdf8',
  '#818cf8',
  '#f472b6',
  '#fb923c',
  '#34d399',
  '#a855f7',
  '#facc15',
  '#22d3ee',
];

const FallingBarsDigit = React.memo<{
  char: string;
  slotOffset: number;
  ecoMode: boolean;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  className?: string;
}>(({ char, slotOffset, ecoMode, primaryHex, secondaryHex, accentHex, className = '' }) => {
  const activeSegs = SEGMENT_MAP[char] ?? SEGMENT_MAP['0'];
  const palettePool = [
    primaryHex,
    accentHex,
    secondaryHex,
    ...FALLING_BAR_PALETTE,
  ];

  const litBars = FALLING_BAR_SPECS.filter((b) => activeSegs[b.segIdx]);

  return (
    <div className={`relative shrink-0 overflow-visible ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={`${slotOffset}-${char}`}
          initial="initial"
          animate="animate"
          exit="exit"
          className="absolute inset-0 overflow-visible"
        >
          {litBars.map((bar, idx) => {
            const c1 = palettePool[(idx + slotOffset * 2 + bar.subIdx) % palettePool.length];
            const c2 = palettePool[(idx + slotOffset * 2 + bar.subIdx + 3) % palettePool.length];
            const fallInDist = 90 + ((idx * 19) % 75);
            const fallOutDist = 95 + ((idx * 23) % 85);
            const enterDelay = ecoMode ? 0 : (idx % 7) * 0.024 + bar.subIdx * 0.015;
            const exitDelay = ecoMode ? 0 : ((litBars.length - 1 - idx) % 6) * 0.018;

            return (
              <motion.span
                key={`${bar.segIdx}-${bar.subIdx}`}
                variants={{
                  initial: ecoMode
                    ? { opacity: 0 }
                    : {
                        y: -fallInDist,
                        opacity: 0,
                        filter: 'blur(7px)',
                        scaleY: bar.horiz ? 1.45 : 1.25,
                      },
                  animate: ecoMode
                    ? { opacity: 1, transition: { duration: 0.14 } }
                    : {
                        y: 0,
                        opacity: 0.94,
                        filter: 'blur(0.55px)',
                        scaleY: 1,
                        transition: {
                          duration: 0.46,
                          delay: enterDelay,
                          ease: [0.16, 1, 0.3, 1],
                        },
                      },
                  exit: ecoMode
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : {
                        y: fallOutDist,
                        opacity: 0,
                        filter: 'blur(8px)',
                        scaleY: bar.horiz ? 1.55 : 1.3,
                        transition: {
                          duration: 0.38,
                          delay: exitDelay,
                          ease: [0.45, 0, 0.85, 0.45],
                        },
                      },
                }}
                className="absolute rounded-full pointer-events-none"
                style={{
                  left: bar.left,
                  top: bar.top,
                  width: bar.width,
                  height: bar.height,
                  background: `linear-gradient(${bar.horiz ? '90deg' : '180deg'}, ${c1}, ${c2})`,
                  boxShadow: ecoMode
                    ? `0 0 6px ${c1}55`
                    : `0 0 12px ${c1}cc, 0 0 24px ${c2}88`,
                }}
              />
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
});

/* ============================================================================
   Main ClockFaces Switcher
============================================================================ */
export const ClockFaces: React.FC<ClockFacesProps> = React.memo(({
  now,
  styleMode,
  is24Hour,
  showSeconds,
  ecoMode,
  palette,
}) => {
  const theme = usePaletteTheme(palette);
  const hours24 = now.getHours();
  const displayHours = is24Hour ? hours24 : hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? 'PM' : 'AM';

  const hh = String(displayHours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  const dd = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  const shortDay = SHORT_VN_DAYS[now.getDay()];
  const dateString = formatDateVietnamese(now);

  const neonDigitShadow = ecoMode
    ? `0 0 8px ${theme.primaryHex}55`
    : `0 0 14px rgba(255,255,255,0.88), 0 0 34px ${theme.primaryHex}dd, 0 0 76px ${theme.secondaryHex}aa`;

  const neonSecondShadow = ecoMode
    ? `0 0 6px ${theme.accentHex}44`
    : `0 0 14px ${theme.accentHex}ee, 0 0 32px ${theme.secondaryHex}aa`;

  // --------------------------------------------------------------------------
  // 1. ANALOG RETRO SYNTHWAVE
  // --------------------------------------------------------------------------
  if (styleMode === 'analog') {
    const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (hours24 % 12) + minutes / 60;

    const secAngle = seconds * 6;
    const minAngle = minutes * 6;
    const hourAngle = hours * 30;

    return (
      <div className="relative flex flex-col items-center justify-center select-none">
        <div
          className="relative flex items-center justify-center"
          style={{
            width: 'clamp(250px, min(68cqh, 82cqw), 520px)',
            height: 'clamp(250px, min(68cqh, 82cqw), 520px)',
          }}
        >
          <div
            className="absolute inset-2 rounded-full transition-all duration-500"
            style={{
              boxShadow: ecoMode
                ? `0 0 22px ${theme.primaryHex}22, inset 0 0 20px ${theme.secondaryHex}22`
                : `0 0 58px ${theme.primaryHex}55, inset 0 0 42px ${theme.secondaryHex}33`,
            }}
          />

          <svg viewBox="-16 -16 372 372" className="w-full h-full overflow-visible drop-shadow-2xl">
            <defs>
              <radialGradient id="dialBg" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0b1544" stopOpacity="0.88" />
                <stop offset="82%" stopColor="#050a26" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#03071c" stopOpacity="0.98" />
              </radialGradient>
              <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.primaryHex} />
                <stop offset="50%" stopColor={theme.secondaryHex} />
                <stop offset="100%" stopColor={theme.accentHex} />
              </linearGradient>
            </defs>

            <circle
              cx="170"
              cy="170"
              r="158"
              fill="url(#dialBg)"
              stroke="url(#rimGrad)"
              strokeWidth={ecoMode ? '2.5' : '4'}
            />
            <circle
              cx="170"
              cy="170"
              r="146"
              fill="none"
              stroke={theme.secondaryHex}
              strokeOpacity="0.22"
              strokeWidth="1"
            />

            {Array.from({ length: 60 }).map((_, idx) => {
              const isHour = idx % 5 === 0;
              const angle = (idx * 6 * Math.PI) / 180;
              const rOuter = 144;
              const rInner = isHour ? 125 : 136;
              return (
                <line
                  key={idx}
                  x1={170 + rInner * Math.sin(angle)}
                  y1={170 - rInner * Math.cos(angle)}
                  x2={170 + rOuter * Math.sin(angle)}
                  y2={170 - rOuter * Math.cos(angle)}
                  stroke={isHour ? theme.primaryHex : theme.accentHex}
                  strokeOpacity={isHour ? 0.95 : 0.38}
                  strokeWidth={isHour ? 3.4 : 1.4}
                  strokeLinecap="round"
                />
              );
            })}

            {[
              { txt: '12', x: 170, y: 108 },
              { txt: '3', x: 236, y: 176 },
              { txt: '6', x: 170, y: 244 },
              { txt: '9', x: 104, y: 176 },
            ].map((num) => (
              <text
                key={num.txt}
                x={num.x}
                y={num.y}
                textAnchor="middle"
                fill="#e2e8f0"
                fillOpacity="0.88"
                fontSize="18"
                fontWeight="700"
                style={{ fontFamily: 'Orbitron, sans-serif' }}
              >
                {num.txt}
              </text>
            ))}

            {/* Wristwatch Recessed Day-Date Complication Window */}
            <g transform="translate(170, 208)">
              <rect
                x="-64"
                y="-15"
                width="128"
                height="26"
                rx="6"
                fill="#03071c"
                stroke={theme.primaryHex}
                strokeOpacity="0.55"
                strokeWidth="1.2"
              />
              <line x1="-22" y1="-15" x2="-22" y2="11" stroke={theme.primaryHex} strokeOpacity="0.3" strokeWidth="1" />
              <text
                x="-43"
                y="3"
                textAnchor="middle"
                fill={theme.primaryHex}
                fontSize="11.5"
                fontWeight="700"
                style={{ fontFamily: 'Orbitron, monospace' }}
              >
                {shortDay}
              </text>
              <text
                x="21"
                y="3"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="11"
                fontWeight="700"
                letterSpacing="0.8"
                style={{ fontFamily: 'Orbitron, monospace' }}
              >
                {dd}-{mo}-{yyyy}
              </text>
            </g>

            {/* Digital Sub-Time */}
            <text
              x="170"
              y="134"
              textAnchor="middle"
              fill={theme.accentHex}
              fontSize="13.5"
              fontWeight="700"
              letterSpacing="1.8"
              style={{ fontFamily: 'Orbitron, monospace' }}
            >
              {hh}:{mm}
              {!is24Hour ? ` ${ampm}` : ''}
            </text>

            {/* Hour Hand */}
            <g transform={`rotate(${hourAngle} 170 170)`}>
              <line x1="170" y1="188" x2="170" y2="90" stroke={theme.primaryHex} strokeWidth="7.5" strokeLinecap="round" />
              <line x1="170" y1="184" x2="170" y2="94" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            </g>

            {/* Minute Hand */}
            <g transform={`rotate(${minAngle} 170 170)`}>
              <line x1="170" y1="192" x2="170" y2="56" stroke={theme.secondaryHex} strokeWidth="5.2" strokeLinecap="round" />
              <line x1="170" y1="188" x2="170" y2="60" stroke="#f8fafc" strokeWidth="1.9" strokeLinecap="round" />
            </g>

            {/* Sweeping Second Hand */}
            {showSeconds && (
              <g transform={`rotate(${secAngle} 170 170)`}>
                <line x1="170" y1="204" x2="170" y2="40" stroke={theme.accentHex} strokeWidth="2.3" strokeLinecap="round" />
              </g>
            )}

            <circle cx="170" cy="170" r="7.5" fill="#ffffff" stroke={theme.primaryHex} strokeWidth="3.2" />
          </svg>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 2. 7-SEGMENT LCD / VFD (Wide Orbitron proportion, compact digit spacing!)
  // --------------------------------------------------------------------------
  if (styleMode === 'segment') {
    const colonLit = ecoMode || now.getSeconds() % 2 === 0;
    const lcdDateChars = `${dd}-${mo}-${yyyy}`.split('');

    return (
      <div className="relative flex flex-col items-center justify-center select-none px-4 w-full">
        <div className="flex items-center justify-center gap-[clamp(0.4rem,0.95cqw,0.85rem)]">
          <SevenSegmentDigit
            char={hh[0]}
            color={theme.primaryHex}
            ecoMode={ecoMode}
            className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto"
          />
          <SevenSegmentDigit
            char={hh[1]}
            color={theme.primaryHex}
            ecoMode={ecoMode}
            className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto"
          />

          {/* Compact 7-Segment Colon Dots */}
          <div className="flex flex-col justify-center gap-[clamp(1.2rem,3.8cqh,2.8rem)] px-0.5 sm:px-1">
            <span
              className="w-[clamp(0.8rem,1.6cqw,1.3rem)] h-[clamp(0.8rem,1.6cqw,1.3rem)] rounded-sm transition-opacity duration-200"
              style={{
                backgroundColor: theme.accentHex,
                opacity: colonLit ? 1 : 0.16,
                boxShadow: colonLit && !ecoMode ? `0 0 10px ${theme.accentHex}b5, 0 0 18px ${theme.accentHex}55` : 'none',
              }}
            />
            <span
              className="w-[clamp(0.8rem,1.6cqw,1.3rem)] h-[clamp(0.8rem,1.6cqw,1.3rem)] rounded-sm transition-opacity duration-200"
              style={{
                backgroundColor: theme.accentHex,
                opacity: colonLit ? 1 : 0.16,
                boxShadow: colonLit && !ecoMode ? `0 0 10px ${theme.accentHex}b5, 0 0 18px ${theme.accentHex}55` : 'none',
              }}
            />
          </div>

          <SevenSegmentDigit
            char={mm[0]}
            color={theme.primaryHex}
            ecoMode={ecoMode}
            className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto"
          />
          <SevenSegmentDigit
            char={mm[1]}
            color={theme.primaryHex}
            ecoMode={ecoMode}
            className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto"
          />

          {(showSeconds || !is24Hour) && (
            <div className="flex flex-col items-start justify-end ml-2 sm:ml-3 gap-2.5">
              {!is24Hour && (
                <span
                  className="font-clock text-[clamp(1rem,2.4cqw,1.75rem)] font-bold tracking-widest"
                  style={{
                    color: theme.secondaryHex,
                    textShadow: ecoMode ? 'none' : `0 0 10px ${theme.secondaryHex}80`,
                  }}
                >
                  {ampm}
                </span>
              )}
              {showSeconds && (
                <div className="flex items-center gap-[clamp(0.25rem,0.55cqw,0.45rem)]">
                  <SevenSegmentDigit
                    char={ss[0]}
                    color={theme.accentHex}
                    ecoMode={ecoMode}
                    className="w-[clamp(2.5rem,6.6cqw,5.4rem)] h-auto"
                  />
                  <SevenSegmentDigit
                    char={ss[1]}
                    color={theme.accentHex}
                    ecoMode={ecoMode}
                    className="w-[clamp(2.5rem,6.6cqw,5.4rem)] h-auto"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Aligned Mirrored VFD Floor Reflection (anchored directly below the digits, extending downward ~50%) */}
        <div
          aria-hidden="true"
          className="relative w-full overflow-hidden pointer-events-none select-none mt-1"
          style={{
            height: 'clamp(3.2rem, 12.5cqh, 6.4rem)',
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 54%, transparent 98%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 54%, transparent 98%)',
            filter: ecoMode ? 'blur(1px)' : 'blur(1.8px)',
          }}
        >
          <div
            className="absolute inset-x-0 bottom-full flex items-center justify-center gap-[clamp(0.4rem,0.95cqw,0.85rem)]"
            style={{
              transform: 'scaleY(-0.58)',
              transformOrigin: 'center bottom',
            }}
          >
            <SevenSegmentDigit char={hh[0]} color={theme.primaryHex} ecoMode className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto" />
            <SevenSegmentDigit char={hh[1]} color={theme.primaryHex} ecoMode className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto" />
            <div className="flex flex-col justify-center gap-[clamp(1.2rem,3.8cqh,2.8rem)] px-0.5 sm:px-1">
              <span
                className="w-[clamp(0.8rem,1.6cqw,1.3rem)] h-[clamp(0.8rem,1.6cqw,1.3rem)] rounded-sm"
                style={{ backgroundColor: theme.accentHex, opacity: colonLit ? 1 : 0.16 }}
              />
              <span
                className="w-[clamp(0.8rem,1.6cqw,1.3rem)] h-[clamp(0.8rem,1.6cqw,1.3rem)] rounded-sm"
                style={{ backgroundColor: theme.accentHex, opacity: colonLit ? 1 : 0.16 }}
              />
            </div>
            <SevenSegmentDigit char={mm[0]} color={theme.primaryHex} ecoMode className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto" />
            <SevenSegmentDigit char={mm[1]} color={theme.primaryHex} ecoMode className="w-[clamp(4.6rem,13.4cqw,10.8rem)] h-auto" />
            {(showSeconds || !is24Hour) && (
              <div className="flex flex-col items-start justify-end ml-2 sm:ml-3 gap-2.5">
                {!is24Hour && (
                  <span className="font-clock text-[clamp(1rem,2.4cqw,1.75rem)] font-bold tracking-widest opacity-0">
                    {ampm}
                  </span>
                )}
                {showSeconds && (
                  <div className="flex items-center gap-[clamp(0.25rem,0.55cqw,0.45rem)]">
                    <SevenSegmentDigit char={ss[0]} color={theme.accentHex} ecoMode className="w-[clamp(2.5rem,6.6cqw,5.4rem)] h-auto" />
                    <SevenSegmentDigit char={ss[1]} color={theme.accentHex} ecoMode className="w-[clamp(2.5rem,6.6cqw,5.4rem)] h-auto" />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Synchronized Wide-Ratio LCD Date + Weekday Strip */}
        <div className="mt-2 flex items-center gap-3.5 sm:gap-5">
          <span
            className="font-clock text-[clamp(1.15rem,2.4cqw,1.8rem)] font-bold tracking-[0.14em] uppercase leading-none"
            style={{
              color: theme.secondaryHex,
              textShadow: ecoMode ? 'none' : `0 0 10px ${theme.secondaryHex}80`,
            }}
          >
            {VIETNAMESE_DAYS[now.getDay()]}
          </span>
          <div className="flex items-center gap-[3px]">
            {lcdDateChars.map((ch, idx) => (
              <SevenSegmentDigit
                key={idx}
                char={ch}
                color={theme.accentHex}
                ecoMode={ecoMode}
                className={
                  ch === '-'
                    ? 'w-[clamp(0.8rem,1.45cqw,1.1rem)] h-auto mx-0.5'
                    : 'w-[clamp(1.15rem,2.25cqw,1.72rem)] h-auto'
                }
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 3. 3D SPLIT-FLAP CALENDAR CLOCK
  // --------------------------------------------------------------------------
  if (styleMode === 'flip') {
    return (
      <div className="relative flex flex-col items-center justify-center select-none px-4">
        <div className="flex items-center gap-3 sm:gap-5">
          <FlipCard
            value={hh}
            label={!is24Hour ? ampm : '24H'}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            ecoMode={ecoMode}
            size="lg"
          />

          <div className="flex flex-col gap-4">
            <span
              className="w-3 h-3 sm:w-4 sm:h-4 rounded-full"
              style={{
                backgroundColor: theme.primaryHex,
                boxShadow: ecoMode ? 'none' : `0 0 14px ${theme.primaryHex}`,
              }}
            />
            <span
              className="w-3 h-3 sm:w-4 sm:h-4 rounded-full"
              style={{
                backgroundColor: theme.primaryHex,
                boxShadow: ecoMode ? 'none' : `0 0 14px ${theme.primaryHex}`,
              }}
            />
          </div>

          <FlipCard
            value={mm}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            ecoMode={ecoMode}
            size="lg"
          />

          {showSeconds && (
            <div className="hidden sm:block">
              <FlipCard
                value={ss}
                label="SEC"
                primaryHex={theme.accentHex}
                secondaryHex={theme.accentHex}
                ecoMode={ecoMode}
                size="sm"
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex items-baseline gap-3 sm:gap-5">
          <span
            className="text-[clamp(1.2rem,2.6cqw,2rem)] font-bold tracking-wider uppercase"
            style={{
              color: theme.primaryHex,
              textShadow: ecoMode ? 'none' : `0 0 16px ${theme.primaryHex}88`,
            }}
          >
            {VIETNAMESE_DAYS[now.getDay()]}
          </span>
          <span
            className="font-clock text-[clamp(1.35rem,3cqw,2.3rem)] font-black tracking-[0.14em] text-white"
            style={{
              textShadow: ecoMode ? 'none' : `0 0 18px ${theme.secondaryHex}99`,
            }}
          >
            {dd} / {mo} / {yyyy}
          </span>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 4. 5x7 LED DOT MATRIX ARCADE
  // --------------------------------------------------------------------------
  if (styleMode === 'matrix') {
    const colonLit = ecoMode || now.getSeconds() % 2 === 0;
    const bigDotStyle = MATRIX_BIG_DOT_STYLE;
    const bigGapStyle = MATRIX_BIG_GAP_STYLE;
    const secDotStyle = MATRIX_SEC_DOT_STYLE;
    const secGapStyle = MATRIX_SEC_GAP_STYLE;

    return (
      <div className="relative flex flex-col items-center justify-center select-none px-4">
        <div className="flex items-center gap-[clamp(0.75rem,2.4cqw,2rem)]">
          <DotMatrixDigit char={hh[0]} color={theme.primaryHex} ecoMode={ecoMode} dotStyle={bigDotStyle} gapStyle={bigGapStyle} />
          <DotMatrixDigit char={hh[1]} color={theme.primaryHex} ecoMode={ecoMode} dotStyle={bigDotStyle} gapStyle={bigGapStyle} />

          <div className="flex flex-col gap-[clamp(1.2rem,4cqh,2.8rem)] px-1">
            <span
              className="w-[clamp(10px,1.5cqw,20px)] h-[clamp(10px,1.5cqw,20px)] rounded-full transition-opacity"
              style={{
                backgroundColor: theme.accentHex,
                opacity: colonLit ? 1 : 0.16,
                boxShadow: colonLit && !ecoMode ? `0 0 16px ${theme.accentHex}` : 'none',
              }}
            />
            <span
              className="w-[clamp(10px,1.5cqw,20px)] h-[clamp(10px,1.5cqw,20px)] rounded-full transition-opacity"
              style={{
                backgroundColor: theme.accentHex,
                opacity: colonLit ? 1 : 0.16,
                boxShadow: colonLit && !ecoMode ? `0 0 16px ${theme.accentHex}` : 'none',
              }}
            />
          </div>

          <DotMatrixDigit char={mm[0]} color={theme.primaryHex} ecoMode={ecoMode} dotStyle={bigDotStyle} gapStyle={bigGapStyle} />
          <DotMatrixDigit char={mm[1]} color={theme.primaryHex} ecoMode={ecoMode} dotStyle={bigDotStyle} gapStyle={bigGapStyle} />

          {showSeconds && (
            <div className="hidden md:flex items-center gap-3 ml-2 pl-4 border-l border-indigo-400/20">
              <DotMatrixDigit char={ss[0]} color={theme.accentHex} ecoMode={ecoMode} dotStyle={secDotStyle} gapStyle={secGapStyle} />
              <DotMatrixDigit char={ss[1]} color={theme.accentHex} ecoMode={ecoMode} dotStyle={secDotStyle} gapStyle={secGapStyle} />
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <span
            className="font-clock text-[clamp(1.05rem,2.2cqw,1.65rem)] font-bold tracking-[0.16em]"
            style={{
              color: theme.primaryHex,
              textShadow: ecoMode ? 'none' : `0 0 16px ${theme.primaryHex}cc`,
            }}
          >
            {dateString}
          </span>
          {!is24Hour && (
            <span
              className="font-clock text-sm sm:text-lg font-bold tracking-widest"
              style={{
                color: theme.accentHex,
                textShadow: ecoMode ? 'none' : `0 0 14px ${theme.accentHex}`,
              }}
            >
              {ampm}
            </span>
          )}
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 5. CYBER ORBITAL RADAR RINGS (Large Analog-scale + 10s Smooth Orbiting Date!)
  // --------------------------------------------------------------------------
  if (styleMode === 'radar') {
    const secFrac = now.getSeconds() / 60;
    const minFrac = (now.getMinutes() + secFrac) / 60;
    const hrFrac = ((hours24 % 12) + minFrac) / 12;

    const ring = (r: number, frac: number) => {
      const c = 2 * Math.PI * r;
      return { c, offset: c * (1 - frac) };
    };
    const rSec = ring(142, secFrac);
    const rMin = ring(121, minFrac);
    const rHr = ring(100, hrFrac);

    return (
      <div className="relative flex flex-col items-center justify-center select-none">
        <div
          className="relative flex items-center justify-center"
          style={{
            width: 'clamp(285px, min(74cqh, 86cqw), 540px)',
            height: 'clamp(285px, min(74cqh, 86cqw), 540px)',
          }}
        >
          {/* Main Orbital Time Rings SVG */}
          <svg viewBox="-16 -16 392 392" className="w-full h-full overflow-visible">
            <defs>
              <filter id="radarNeonGlow" filterUnits="userSpaceOnUse" x="-60" y="-60" width="480" height="480">
                <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="outerGlow" />
                <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="innerGlow" />
                <feMerge>
                  <feMergeNode in="outerGlow" />
                  <feMergeNode in="outerGlow" />
                  <feMergeNode in="innerGlow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer orbital track guide */}
            <circle
              cx="180"
              cy="180"
              r="168"
              fill="none"
              stroke={theme.primaryHex}
              strokeOpacity="0.16"
              strokeWidth="1.2"
              strokeDasharray="4 7"
            />

            <g transform="rotate(-90 180 180)">
              <circle cx="180" cy="180" r="142" fill="none" stroke="rgba(129,140,248,0.14)" strokeWidth="7" />
              <circle cx="180" cy="180" r="121" fill="none" stroke="rgba(129,140,248,0.14)" strokeWidth="7" />
              <circle cx="180" cy="180" r="100" fill="none" stroke="rgba(129,140,248,0.14)" strokeWidth="7" />

              {/* Hours Arc */}
              <circle
                cx="180"
                cy="180"
                r="100"
                fill="none"
                stroke={theme.secondaryHex}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeDasharray={rHr.c}
                strokeDashoffset={rHr.offset}
                className="transition-[stroke-dashoffset] duration-500"
                filter={ecoMode ? undefined : 'url(#radarNeonGlow)'}
              />

              {/* Minutes Arc */}
              <circle
                cx="180"
                cy="180"
                r="121"
                fill="none"
                stroke={theme.primaryHex}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={rMin.c}
                strokeDashoffset={rMin.offset}
                className="transition-[stroke-dashoffset] duration-500"
                filter={ecoMode ? undefined : 'url(#radarNeonGlow)'}
              />

              {/* Seconds Arc */}
              {showSeconds && (
                <circle
                  cx="180"
                  cy="180"
                  r="142"
                  fill="none"
                  stroke={theme.accentHex}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={rSec.c}
                  strokeDashoffset={rSec.offset}
                  className="transition-[stroke-dashoffset] duration-300"
                  filter={ecoMode ? undefined : 'url(#radarNeonGlow)'}
                />
              )}
            </g>
          </svg>

          {/* Continuously Orbiting Outer Date Layer (1 full smooth circle every 10s) */}
          <svg
            viewBox="-16 -16 392 392"
            className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none ${
              ecoMode ? '' : 'radar-orbit-spin'
            }`}
          >
            <defs>
              <path
                id="radarDateFullCircle"
                d="M 180,12 A 168,168 0 1,1 179.9,12"
                fill="none"
              />
            </defs>
            <text
              fill={theme.primaryHex}
              fontSize="14.5"
              fontWeight="700"
              letterSpacing="2.8"
              filter={ecoMode ? undefined : 'url(#radarNeonGlow)'}
              style={{ fontFamily: 'Chakra Petch, sans-serif' }}
            >
              <textPath href="#radarDateFullCircle" startOffset="50%" textAnchor="middle">
                ✦ {dateString.toUpperCase()} ✦
              </textPath>
            </text>
            {/* Accent satellite dot opposite the orbiting date */}
            <circle
              cx="180"
              cy="12"
              r="3.2"
              fill={theme.accentHex}
              filter={ecoMode ? undefined : 'url(#radarNeonGlow)'}
            />
          </svg>

          {/* Giant Center Numerals */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            {!is24Hour && (
              <span className="font-clock text-sm sm:text-base font-bold tracking-widest mb-1" style={{ color: theme.primaryHex }}>
                {ampm}
              </span>
            )}
            <div
              className="font-clock flex items-center justify-center text-[clamp(2.8rem,8.8cqh,4.6rem)] font-extrabold text-white leading-none"
              style={{ textShadow: ecoMode ? 'none' : `0 0 28px ${theme.primaryHex}cc` }}
            >
              <span className="inline-flex justify-center w-[0.78em]">{hh[0]}</span>
              <span className="inline-flex justify-center w-[0.78em]">{hh[1]}</span>
              <span className="inline-flex justify-center w-[0.34em]" style={{ color: theme.primaryHex }}>:</span>
              <span className="inline-flex justify-center w-[0.78em]">{mm[0]}</span>
              <span className="inline-flex justify-center w-[0.78em]">{mm[1]}</span>
            </div>
            {showSeconds && (
              <div
                className="font-clock flex items-center justify-center text-[clamp(1.25rem,3.8cqh,2rem)] font-bold mt-2"
                style={{ color: theme.accentHex }}
              >
                <span className="inline-flex justify-center w-[0.78em]">{ss[0]}</span>
                <span className="inline-flex justify-center w-[0.78em]">{ss[1]}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 6. MINIMALIST GIANT HORIZON (Matched to Dual-Tone Gradient Reference)
  // --------------------------------------------------------------------------
  if (styleMode === 'minimal') {
    const hourGrad = 'linear-gradient(180deg, #61daff 0%, #5b7bff 100%)';
    const minGrad = 'linear-gradient(180deg, #ffba69 0%, #ff6b8b 100%)';

    return (
      <div className="relative flex flex-col items-center justify-center select-none text-center px-4">
        <div
          className="flex items-stretch justify-center gap-2 sm:gap-4"
          style={{ fontSize: 'clamp(5rem, min(20cqw, 36cqh), 15rem)' }}
        >
          <div
            className="font-glass flex items-center font-semibold leading-none tracking-tight"
            style={{
              filter: ecoMode ? 'none' : 'drop-shadow(0 6px 26px rgba(2,5,21,0.45))',
            }}
          >
            <AnimatedDigit char={hh[0]} ecoMode={ecoMode} textShadow="none" gradient={hourGrad} className="w-[0.68em]" />
            <AnimatedDigit char={hh[1]} ecoMode={ecoMode} textShadow="none" gradient={hourGrad} className="w-[0.68em]" />

            {/* Dual soft grey colon dots matching reference */}
            <span className="inline-flex flex-col items-center justify-center gap-[0.14em] w-[0.28em] shrink-0">
              <span className="w-[0.12em] h-[0.12em] rounded-full bg-[#9ca3af]" />
              <span className="w-[0.12em] h-[0.12em] rounded-full bg-[#9ca3af]" />
            </span>

            <AnimatedDigit char={mm[0]} ecoMode={ecoMode} textShadow="none" gradient={minGrad} className="w-[0.68em]" />
            <AnimatedDigit char={mm[1]} ecoMode={ecoMode} textShadow="none" gradient={minGrad} className="w-[0.68em]" />
          </div>

          {(showSeconds || !is24Hour) && (
            <div
              className="flex flex-col items-start justify-between self-stretch ml-1 sm:ml-2 shrink-0"
              style={{
                minWidth: '3.2rem',
                paddingTop: '0.132em',
                paddingBottom: '0.096em',
              }}
            >
              {!is24Hour ? (
                <span
                  className="font-glass text-[clamp(1.05rem,2.4cqw,1.8rem)] font-semibold tracking-wider leading-none"
                  style={{ color: '#f3cf68' }}
                >
                  {ampm}
                </span>
              ) : (
                <span />
              )}

              {showSeconds ? (
                <div
                  className="font-glass flex items-center justify-start font-semibold leading-none"
                  style={{
                    color: '#2dd4bf',
                    fontSize: 'clamp(1.3rem, min(4.2cqw, 8cqh), 3rem)',
                  }}
                >
                  <span className="inline-flex justify-center w-[0.66em] shrink-0">{ss[0]}</span>
                  <span className="inline-flex justify-center w-[0.66em] shrink-0">{ss[1]}</span>
                </div>
              ) : (
                <span />
              )}
            </div>
          )}
        </div>

        <p
          className="mt-4 sm:mt-5 font-glass text-[clamp(1.15rem,2.7cqw,2rem)] font-medium tracking-wide"
          style={{
            color: '#b86ef5',
            textShadow: ecoMode ? 'none' : '0 2px 14px rgba(2,5,21,0.45)',
          }}
        >
          {dateString}
        </p>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 7. TRANSLUCENT DUAL GLASS WIDGET (Frosted Digital + Transparent Analog Dial)
  // --------------------------------------------------------------------------
  if (styleMode === 'glassDual') {
    const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (hours24 % 12) + minutes / 60;

    const secAngle = seconds * 6;
    const minAngle = minutes * 6;
    const hourAngle = hours * 30;
    const dayName = VIETNAMESE_DAYS[now.getDay()];
    const fullDateOnly = `${dd} Tháng ${mo}, ${yyyy}`;
    const tzOffsetMin = -now.getTimezoneOffset();
    const tzSign = tzOffsetMin >= 0 ? '+' : '-';
    const tzHours = Math.floor(Math.abs(tzOffsetMin) / 60);
    const tzLabel = `UTC${tzSign}${tzHours}`;

    return (
      <div className="relative flex items-center justify-center select-none px-4 w-full">
        <div
          className="relative w-full max-w-[920px] rounded-[28px] sm:rounded-[34px] px-6 sm:px-10 py-6 sm:py-8 bg-black/[0.04] backdrop-blur-[2px] flex flex-col sm:flex-row items-center justify-between gap-6 sm:gap-8 overflow-hidden"
          style={{
            boxShadow: ecoMode
              ? '0 10px 26px rgba(2,5,21,0.2), 0 0 0 0.5px rgba(255,255,255,0.18), inset 0 0.5px 0 rgba(255,255,255,0.24)'
              : '0 20px 52px rgba(2,5,21,0.28), 0 0 0 0.5px rgba(255,255,255,0.2), inset 0 0.5px 0 rgba(255,255,255,0.28), inset 0 -0.5px 0 rgba(255,255,255,0.06)',
          }}
        >
          {/* Crisp delicate top-edge glass bevel sheen (keeps center crystal clear) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(145deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 24%, rgba(255,255,255,0) 46%)',
            }}
          />

          {/* Left: Crisp Clean Digital Time & Layered Unboxed Date */}
          <div className="relative z-10 flex flex-col items-center sm:items-start text-center sm:text-left min-w-0">
            <span
              className="text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-white/80 mb-1"
              style={{ textShadow: '0 1px 8px rgba(0,0,0,0.32)' }}
            >
              {dayName}
            </span>

            <div className="flex items-baseline gap-2.5">
              <div
                className="font-glass flex items-center font-normal text-white leading-none tracking-tight"
                style={{
                  fontSize: 'clamp(3.6rem, min(14cqw, 26cqh), 8.8rem)',
                  textShadow: ecoMode ? '0 2px 10px rgba(0,0,0,0.25)' : '0 4px 24px rgba(2,5,21,0.36)',
                }}
              >
                <span className="inline-flex justify-center w-[0.64em] shrink-0">{hh[0]}</span>
                <span className="inline-flex justify-center w-[0.64em] shrink-0">{hh[1]}</span>
                <span className="inline-flex justify-center w-[0.26em] shrink-0 opacity-90">:</span>
                <span className="inline-flex justify-center w-[0.64em] shrink-0">{mm[0]}</span>
                <span className="inline-flex justify-center w-[0.64em] shrink-0">{mm[1]}</span>
              </div>

              {(showSeconds || !is24Hour) && (
                <div className="flex flex-col items-start justify-end gap-0.5 pb-1">
                  {!is24Hour && (
                    <span
                      className="font-glass text-sm sm:text-lg font-semibold tracking-widest"
                      style={{ color: theme.primaryHex, textShadow: '0 1px 8px rgba(0,0,0,0.35)' }}
                    >
                      {ampm}
                    </span>
                  )}
                  {showSeconds && (
                    <div
                      className="font-glass flex items-center text-lg sm:text-2xl font-medium text-white/85 leading-none"
                      style={{ textShadow: '0 2px 10px rgba(0,0,0,0.32)' }}
                    >
                      <span className="inline-flex justify-center w-[0.64em] shrink-0">{ss[0]}</span>
                      <span className="inline-flex justify-center w-[0.64em] shrink-0">{ss[1]}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="mt-2 sm:mt-3 flex flex-col items-center sm:items-start gap-0.5"
              style={{ textShadow: '0 1px 10px rgba(0,0,0,0.32)' }}
            >
              <span className="font-glass text-lg sm:text-2xl font-semibold text-white leading-tight">
                {dayName}
              </span>
              <span className="font-glass text-sm sm:text-lg font-medium text-white/85">
                {fullDateOnly}
              </span>
              <span className="font-glass text-xs font-medium tracking-wider text-white/70 mt-0.5">
                {tzLabel}
              </span>
            </div>
          </div>

          {/* Right: Crystal-Clear Transparent Analog Dial */}
          <div
            className="relative z-10 flex items-center justify-center shrink-0"
            style={{
              width: 'clamp(160px, min(33cqw, 45cqh), 268px)',
              height: 'clamp(160px, min(33cqw, 45cqh), 268px)',
            }}
          >
            <svg viewBox="0 0 240 240" className="w-full h-full overflow-visible drop-shadow-[0_2px_10px_rgba(0,0,0,0.28)]">
              <circle
                cx="120"
                cy="120"
                r="112"
                fill="rgba(255,255,255,0.01)"
                stroke="rgba(255,255,255,0.26)"
                strokeWidth="0.75"
              />

              {Array.from({ length: 60 }).map((_, idx) => {
                const isHour = idx % 5 === 0;
                const angle = (idx * 6 * Math.PI) / 180;
                const rOuter = 104;
                const rInner = isHour ? 90 : 98;
                return (
                  <line
                    key={idx}
                    x1={120 + rInner * Math.sin(angle)}
                    y1={120 - rInner * Math.cos(angle)}
                    x2={120 + rOuter * Math.sin(angle)}
                    y2={120 - rOuter * Math.cos(angle)}
                    stroke="#ffffff"
                    strokeOpacity={isHour ? 0.95 : 0.42}
                    strokeWidth={isHour ? 2.4 : 1}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Hour Hand */}
              <g transform={`rotate(${hourAngle} 120 120)`}>
                <line
                  x1="120"
                  y1="130"
                  x2="120"
                  y2="68"
                  stroke="rgba(255,255,255,0.96)"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Minute Hand */}
              <g transform={`rotate(${minAngle} 120 120)`}>
                <line
                  x1="120"
                  y1="134"
                  x2="120"
                  y2="42"
                  stroke="rgba(255,255,255,0.96)"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Sweeping Accent Second Hand */}
              {showSeconds && (
                <g transform={`rotate(${secAngle} 120 120)`}>
                  <line
                    x1="120"
                    y1="142"
                    x2="120"
                    y2="30"
                    stroke={theme.accentHex}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </g>
              )}

              <circle
                cx="120"
                cy="120"
                r="5.5"
                fill={theme.accentHex}
                stroke="#ffffff"
                strokeWidth="1.6"
              />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 8. CRYSTAL TRANSLUCENT GLASS (Bold Optical Glass + Seconds Color Sweep Across Digits)
  // --------------------------------------------------------------------------
  if (styleMode === 'glassCrystal') {
    const smoothSecFrac = ((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * 100;
    const dayName = VIETNAMESE_DAYS[now.getDay()];
    const sweepPct = showSeconds ? Math.max(0, Math.min(100, smoothSecFrac)) : 100;
    const featherEnd = Math.min(100, sweepPct + 10);
    const digitSweepGradient = `linear-gradient(90deg, rgba(255,255,255,0.95) 0%, ${theme.primaryHex} ${Math.max(
      2,
      sweepPct * 0.55
    ).toFixed(2)}%, ${theme.accentHex} ${sweepPct.toFixed(2)}%, rgba(255,255,255,0.52) ${featherEnd.toFixed(
      2
    )}%, rgba(255,255,255,0.52) 100%)`;

    return (
      <div className="relative flex items-center justify-center select-none px-4 w-full">
        <div
          className="relative flex flex-col items-center justify-center text-center px-8 sm:px-14 py-7 sm:py-10 rounded-[34px] bg-black/[0.04] backdrop-blur-[2px] overflow-hidden"
          style={{
            boxShadow: ecoMode
              ? '0 10px 26px rgba(2,5,21,0.2), 0 0 0 0.5px rgba(255,255,255,0.18), inset 0 0.5px 0 rgba(255,255,255,0.24)'
              : '0 20px 52px rgba(2,5,21,0.28), 0 0 0 0.5px rgba(255,255,255,0.2), inset 0 0.5px 0 rgba(255,255,255,0.28), inset 0 -0.5px 0 rgba(255,255,255,0.06)',
          }}
        >
          {/* Subtle upper-rim optical glass reflection only (zero milky haze over digits) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(150deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 22%, rgba(255,255,255,0) 44%)',
            }}
          />

          <span
            className="relative z-10 font-glass text-xs sm:text-sm font-bold tracking-[0.26em] uppercase text-white/90 mb-2"
            style={{ textShadow: '0 1px 10px rgba(0,0,0,0.32)' }}
          >
            {dayName}
          </span>

          <div
            className="relative z-10 flex items-baseline justify-center gap-2 sm:gap-4"
            style={{
              filter: ecoMode
                ? 'drop-shadow(0 2px 10px rgba(0,0,0,0.28))'
                : 'drop-shadow(0 6px 24px rgba(2,5,21,0.42))',
            }}
          >
            <div
              className="font-glass flex items-center font-bold leading-none tracking-tight bg-clip-text text-transparent"
              style={{
                fontSize: 'clamp(5rem, min(20cqw, 34cqh), 14.5rem)',
                backgroundImage: digitSweepGradient,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              <span className="inline-flex justify-center w-[0.64em] shrink-0">{hh[0]}</span>
              <span className="inline-flex justify-center w-[0.64em] shrink-0">{hh[1]}</span>
              <span className="inline-flex justify-center w-[0.26em] shrink-0">:</span>
              <span className="inline-flex justify-center w-[0.64em] shrink-0">{mm[0]}</span>
              <span className="inline-flex justify-center w-[0.64em] shrink-0">{mm[1]}</span>
            </div>

            {(showSeconds || !is24Hour) && (
              <div className="flex flex-col items-start justify-end pb-2 sm:pb-3 gap-1">
                {!is24Hour && (
                  <span
                    className="font-glass text-base sm:text-2xl font-bold tracking-widest bg-clip-text text-transparent"
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${theme.primaryHex}, ${theme.accentHex})`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                    {ampm}
                  </span>
                )}
                {showSeconds && (
                  <div
                    className="font-glass flex items-center font-bold leading-none bg-clip-text text-transparent"
                    style={{
                      fontSize: 'clamp(1.7rem, min(5.5cqw, 10cqh), 4.2rem)',
                      backgroundImage: digitSweepGradient,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                    <span className="inline-flex justify-center w-[0.64em] shrink-0">{ss[0]}</span>
                    <span className="inline-flex justify-center w-[0.64em] shrink-0">{ss[1]}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Translucent Seconds Progress Hairline */}
          <div className="relative z-10 w-64 sm:w-[26rem] h-[2.5px] rounded-full bg-white/25 overflow-hidden my-5">
            <div
              className="h-full rounded-full"
              style={{
                width: `${sweepPct}%`,
                background: `linear-gradient(90deg, rgba(255,255,255,0.85), ${theme.primaryHex}, ${theme.accentHex})`,
              }}
            />
          </div>

          <div
            className="relative z-10 flex items-center gap-3 font-glass text-sm sm:text-xl font-semibold text-white/90"
            style={{ textShadow: '0 1px 10px rgba(0,0,0,0.32)' }}
          >
            <span>{dd} Tháng {mo}, {yyyy}</span>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 9. FALLING LUMINOUS MULTI-COLOR LIGHT BARS
  // --------------------------------------------------------------------------
  if (styleMode === 'fallingBars') {
    const colonLit = ecoMode || now.getSeconds() % 2 === 0;
    return (
      <div className="relative flex flex-col items-center justify-center select-none px-4">
        <div className="flex items-center gap-[clamp(0.6rem,1.4cqw,1.25rem)]">
          <FallingBarsDigit
            char={hh[0]}
            slotOffset={0}
            ecoMode={ecoMode}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            accentHex={theme.accentHex}
            className="w-[clamp(4.4rem,12.5cqw,9.8rem)] h-[clamp(6.8rem,19.5cqw,15.2rem)]"
          />
          <FallingBarsDigit
            char={hh[1]}
            slotOffset={1}
            ecoMode={ecoMode}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            accentHex={theme.accentHex}
            className="w-[clamp(4.4rem,12.5cqw,9.8rem)] h-[clamp(6.8rem,19.5cqw,15.2rem)]"
          />

          {/* Glowing multi-color colon bars */}
          <div className="flex flex-col justify-center gap-[clamp(1.25rem,3.8cqh,2.7rem)] px-0.5 sm:px-1.5">
            <span
              className="w-[clamp(0.7rem,1.35cqw,1.15rem)] h-[clamp(1.1rem,2.3cqh,1.8rem)] rounded-full transition-opacity duration-200"
              style={{
                background: `linear-gradient(180deg, ${theme.primaryHex}, ${theme.accentHex})`,
                opacity: colonLit ? 0.95 : 0.2,
                filter: ecoMode ? undefined : 'blur(0.6px)',
                boxShadow: colonLit && !ecoMode ? `0 0 16px ${theme.primaryHex}, 0 0 28px ${theme.accentHex}88` : 'none',
              }}
            />
            <span
              className="w-[clamp(0.7rem,1.35cqw,1.15rem)] h-[clamp(1.1rem,2.3cqh,1.8rem)] rounded-full transition-opacity duration-200"
              style={{
                background: `linear-gradient(180deg, ${theme.accentHex}, ${theme.secondaryHex})`,
                opacity: colonLit ? 0.95 : 0.2,
                filter: ecoMode ? undefined : 'blur(0.6px)',
                boxShadow: colonLit && !ecoMode ? `0 0 16px ${theme.accentHex}, 0 0 28px ${theme.secondaryHex}88` : 'none',
              }}
            />
          </div>

          <FallingBarsDigit
            char={mm[0]}
            slotOffset={2}
            ecoMode={ecoMode}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            accentHex={theme.accentHex}
            className="w-[clamp(4.4rem,12.5cqw,9.8rem)] h-[clamp(6.8rem,19.5cqw,15.2rem)]"
          />
          <FallingBarsDigit
            char={mm[1]}
            slotOffset={3}
            ecoMode={ecoMode}
            primaryHex={theme.primaryHex}
            secondaryHex={theme.secondaryHex}
            accentHex={theme.accentHex}
            className="w-[clamp(4.4rem,12.5cqw,9.8rem)] h-[clamp(6.8rem,19.5cqw,15.2rem)]"
          />

          {(showSeconds || !is24Hour) && (
            <div className="flex flex-col items-start justify-end ml-2 sm:ml-3 gap-3 self-end pb-1">
              {!is24Hour && (
                <span
                  className="font-clock text-[clamp(1rem,2.2cqw,1.65rem)] font-bold tracking-widest"
                  style={{
                    color: theme.secondaryHex,
                    textShadow: ecoMode ? 'none' : `0 0 14px ${theme.secondaryHex}`,
                  }}
                >
                  {ampm}
                </span>
              )}
              {showSeconds && (
                <div className="flex items-center gap-[clamp(0.3rem,0.75cqw,0.65rem)]">
                  <FallingBarsDigit
                    char={ss[0]}
                    slotOffset={4}
                    ecoMode={ecoMode}
                    primaryHex={theme.accentHex}
                    secondaryHex={theme.primaryHex}
                    accentHex={theme.secondaryHex}
                    className="w-[clamp(2.3rem,6.1cqw,4.8rem)] h-[clamp(3.6rem,9.6cqw,7.5rem)]"
                  />
                  <FallingBarsDigit
                    char={ss[1]}
                    slotOffset={5}
                    ecoMode={ecoMode}
                    primaryHex={theme.secondaryHex}
                    secondaryHex={theme.accentHex}
                    accentHex={theme.primaryHex}
                    className="w-[clamp(2.3rem,6.1cqw,4.8rem)] h-[clamp(3.6rem,9.6cqw,7.5rem)]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <p
          className="mt-6 text-[clamp(1.05rem,2.3cqw,1.7rem)] font-semibold tracking-wider text-white/90"
          style={{ textShadow: ecoMode ? 'none' : `0 0 18px ${theme.primaryHex}aa` }}
        >
          {dateString}
        </p>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 10. DEFAULT HERO: Giant 80s Digital Neon + Mirrored Floor Reflection
  // --------------------------------------------------------------------------
  return (
    <div className="relative flex flex-col items-center justify-center select-none px-2 w-full">
      <div className="relative flex items-baseline justify-center gap-1 sm:gap-3">
        <div
          className="font-clock flex items-center font-extrabold tracking-wider text-white leading-none"
          style={{ fontSize: 'clamp(4.8rem, min(19cqw, 33cqh), 14.5rem)' }}
        >
          <AnimatedDigit char={hh[0]} ecoMode={ecoMode} textShadow={neonDigitShadow} className="w-[0.78em]" />
          <AnimatedDigit char={hh[1]} ecoMode={ecoMode} textShadow={neonDigitShadow} className="w-[0.78em]" />

          <span
            className={`mx-0.5 sm:mx-2 inline-block transition-opacity duration-300 ${
              !ecoMode && now.getSeconds() % 2 === 1 ? 'opacity-65' : 'opacity-100'
            }`}
            style={{
              color: theme.primaryHex,
              textShadow: neonDigitShadow,
            }}
          >
            :
          </span>

          <AnimatedDigit char={mm[0]} ecoMode={ecoMode} textShadow={neonDigitShadow} className="w-[0.78em]" />
          <AnimatedDigit char={mm[1]} ecoMode={ecoMode} textShadow={neonDigitShadow} className="w-[0.78em]" />
        </div>

        {(showSeconds || !is24Hour) && (
          <div className="flex flex-col items-start justify-end ml-1 sm:ml-3 pb-1 sm:pb-3 gap-1">
            {!is24Hour && (
              <span
                className="font-clock text-sm sm:text-xl md:text-2xl font-bold tracking-widest"
                style={{
                  color: theme.primaryHex,
                  textShadow: ecoMode ? 'none' : `0 0 12px ${theme.primaryHex}cc`,
                }}
              >
                {ampm}
              </span>
            )}
            {showSeconds && (
              <div
                className="font-clock flex items-center font-bold leading-none"
                style={{
                  color: theme.accentHex,
                  fontSize: 'clamp(1.8rem, min(6.2cqw, 11cqh), 5rem)',
                }}
              >
                <AnimatedDigit char={ss[0]} ecoMode={ecoMode} textShadow={neonSecondShadow} className="w-[0.78em]" />
                <AnimatedDigit char={ss[1]} ecoMode={ecoMode} textShadow={neonSecondShadow} className="w-[0.78em]" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Aligned Glossy Mirrored Floor Reflection (extends downward ~50% of digit height & fades out) */}
      <div
        aria-hidden="true"
        className="relative w-full overflow-hidden pointer-events-none select-none -mt-0.5"
        style={{
          height: 'clamp(3.4rem, 13.5cqh, 6.8rem)',
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.18) 54%, transparent 98%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.18) 54%, transparent 98%)',
          filter: ecoMode ? 'blur(1px)' : 'blur(2px)',
        }}
      >
        <div
          className="absolute inset-x-0 bottom-full flex items-baseline justify-center gap-1 sm:gap-3"
          style={{
            transform: 'scaleY(-0.6)',
            transformOrigin: 'center bottom',
          }}
        >
          <div
            className="font-clock flex items-center font-extrabold tracking-wider leading-none"
            style={{
              fontSize: 'clamp(4.8rem, min(19cqw, 33cqh), 14.5rem)',
              color: theme.primaryHex,
              textShadow: ecoMode ? 'none' : `0 0 22px ${theme.primaryHex}cc`,
            }}
          >
            <span className="inline-flex justify-center w-[0.78em]">{hh[0]}</span>
            <span className="inline-flex justify-center w-[0.78em]">{hh[1]}</span>
            <span
              className={`mx-0.5 sm:mx-2 inline-block ${
                !ecoMode && now.getSeconds() % 2 === 1 ? 'opacity-65' : 'opacity-100'
              }`}
            >
              :
            </span>
            <span className="inline-flex justify-center w-[0.78em]">{mm[0]}</span>
            <span className="inline-flex justify-center w-[0.78em]">{mm[1]}</span>
          </div>

          {(showSeconds || !is24Hour) && (
            <div className="flex flex-col items-start justify-end ml-1 sm:ml-3 pb-1 sm:pb-3 gap-1">
              {!is24Hour && (
                <span className="font-clock text-sm sm:text-xl md:text-2xl font-bold tracking-widest opacity-0">
                  {ampm}
                </span>
              )}
              {showSeconds && (
                <div
                  className="font-clock flex items-center font-bold leading-none"
                  style={{
                    color: theme.accentHex,
                    fontSize: 'clamp(1.8rem, min(6.2cqw, 11cqh), 5rem)',
                    textShadow: ecoMode ? 'none' : `0 0 14px ${theme.accentHex}99`,
                  }}
                >
                  <span className="inline-flex justify-center w-[0.78em]">{ss[0]}</span>
                  <span className="inline-flex justify-center w-[0.78em]">{ss[1]}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 sm:mt-3 flex items-center gap-3 text-[clamp(1.05rem,2.3cqw,1.7rem)] font-semibold tracking-wide text-indigo-50/95">
        <span style={{ textShadow: ecoMode ? 'none' : `0 0 14px ${theme.secondaryHex}aa` }}>
          {dateString}
        </span>
      </div>
    </div>
  );
});
