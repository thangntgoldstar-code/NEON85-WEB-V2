import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2 } from 'lucide-react';
import { NeonPalette, X55Button } from '../types/clock';
import { usePaletteTheme } from '../utils/smoothTheme';

interface X55ShellProps {
  enabled: boolean;
  palette?: NeonPalette;
  onX55Action: (btn: X55Button) => void;
  onExitFrame: () => void;
  children: React.ReactNode;
}

export const X55Shell: React.FC<X55ShellProps> = ({
  enabled,
  palette = 'outrun',
  onX55Action,
  onExitFrame,
  children,
}) => {
  const theme = usePaletteTheme(palette);
  const screenBoxRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    if (!enabled) return;
    const el = screenBoxRef.current;
    if (!el) return;

    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / 1280);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [enabled]);

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#020410] flex flex-col items-center justify-center p-3 sm:p-5 select-none">
      {/* Top Action Bar to return to Fullscreen */}
      <div className="w-full max-w-[1180px] flex items-center justify-between mb-2.5 px-2 shrink-0">
        <div className="text-xs sm:text-sm text-indigo-200/80">
          Mô phỏng Powkiddy X55 · ROCKNIX / PortMaster (1280×720)
        </div>
        <button
          type="button"
          onClick={onExitFrame}
          style={{
            backgroundColor: `${theme.primaryHex}2b`,
            borderColor: `${theme.primaryHex}88`,
          }}
          className="min-h-[36px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors hover:brightness-110"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Thoát khung X55 (Toàn màn hình)</span>
        </button>
      </div>

      {/* Handheld Body */}
      <div
        style={{
          boxShadow: `0 24px 80px rgba(0,0,0,0.85), 0 0 42px ${theme.primaryHex}2e`,
        }}
        className="relative w-full max-w-[1180px] rounded-[38px] bg-gradient-to-b from-[#1a2242] via-[#101630] to-[#0a0e22] border-2 border-indigo-400/25 p-4 sm:p-5 flex items-center gap-3 sm:gap-5"
      >
        {/* Left Controls: L2 + L1 + D-Pad + Analog Stick + SELECT */}
        <div className="hidden md:flex flex-col items-center justify-between w-28 shrink-0 py-2 gap-3.5 self-stretch">
          {/* Shoulder Triggers L2 / L1 */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => onX55Action('L2')}
              title="L2: Đổi phông nền động"
              className="w-20 h-6 rounded-t-xl rounded-b-sm bg-[#070a1a] border border-indigo-400/25 text-[11px] font-bold text-indigo-300 hover:text-white hover:border-indigo-300/60 active:translate-y-0.5 cursor-pointer transition-colors"
            >
              L2
            </button>
            <button
              type="button"
              onClick={() => onX55Action('L1')}
              title="L1: Chế độ trước"
              className="w-20 h-7 rounded-lg bg-[#090d20] border border-indigo-400/30 text-xs font-bold text-indigo-100 hover:text-white hover:border-indigo-300/65 active:translate-y-0.5 cursor-pointer transition-colors"
            >
              L1
            </button>
          </div>

          {/* D-Pad */}
          <div className="relative w-24 h-24 flex items-center justify-center">
            <div className="grid grid-cols-3 grid-rows-3 w-22 h-22">
              <div />
              <button
                type="button"
                onClick={() => onX55Action('UP')}
                title="D-Pad Lên"
                className="bg-[#080c1d] border border-indigo-400/25 rounded-t-md flex items-center justify-center text-indigo-300 hover:text-white hover:bg-[#121a3d] active:scale-95 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => onX55Action('LEFT')}
                title="D-Pad Trái"
                className="bg-[#080c1d] border border-indigo-400/25 rounded-l-md flex items-center justify-center text-indigo-300 hover:text-white hover:bg-[#121a3d] active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="bg-[#080c1d] flex items-center justify-center">
                <span className="w-3 h-3 rounded-full bg-indigo-950 border border-indigo-500/25" />
              </div>
              <button
                type="button"
                onClick={() => onX55Action('RIGHT')}
                title="D-Pad Phải"
                className="bg-[#080c1d] border border-indigo-400/25 rounded-r-md flex items-center justify-center text-indigo-300 hover:text-white hover:bg-[#121a3d] active:scale-95 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => onX55Action('DOWN')}
                title="D-Pad Xuống (Màn hình chính: Hướng dẫn phím & About)"
                className="bg-[#080c1d] border border-indigo-400/25 rounded-b-md flex items-center justify-center text-indigo-300 hover:text-white hover:bg-[#121a3d] active:scale-95 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <div />
            </div>
          </div>

          {/* Left Stick + SELECT */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-11 h-11 rounded-full bg-[#070b1a] border-2 border-indigo-500/25 shadow-inner flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-[#0e1530] border border-indigo-400/20" />
            </div>
            <button
              type="button"
              onClick={() => onX55Action('SELECT')}
              title="SELECT: Thoát ứng dụng (có xác nhận)"
              className="px-3 py-1 rounded-full bg-[#080c1d] border border-indigo-400/30 hover:border-indigo-300/65 text-[10px] font-bold tracking-wider text-indigo-200 hover:text-white active:scale-95 cursor-pointer transition-colors"
            >
              SELECT
            </button>
          </div>
        </div>

        {/* Center 5.5" 16:9 IPS Screen — True 1280x720 Virtual Canvas scaled cleanly */}
        <div
          ref={screenBoxRef}
          className="relative flex-1 aspect-[16/9] rounded-xl overflow-hidden border-[6px] border-[#050816] shadow-[inset_0_0_24px_rgba(0,0,0,0.9)] bg-[#03071c]"
        >
          <div
            style={{
              width: '1280px',
              height: '720px',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="relative overflow-hidden"
          >
            {children}
          </div>
        </div>

        {/* Right Controls: R2 + R1 + ABXY + Right Stick + START */}
        <div className="hidden md:flex flex-col items-center justify-between w-28 shrink-0 py-2 gap-3.5 self-stretch">
          {/* Shoulder Triggers R2 / R1 */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => onX55Action('R2')}
              title="R2: Đổi bảng màu neon"
              className="w-20 h-6 rounded-t-xl rounded-b-sm bg-[#070a1a] border border-indigo-400/25 text-[11px] font-bold text-indigo-300 hover:text-white hover:border-indigo-300/60 active:translate-y-0.5 cursor-pointer transition-colors"
            >
              R2
            </button>
            <button
              type="button"
              onClick={() => onX55Action('R1')}
              title="R1: Chế độ tiếp theo"
              className="w-20 h-7 rounded-lg bg-[#090d20] border border-indigo-400/30 text-xs font-bold text-indigo-100 hover:text-white hover:border-indigo-300/65 active:translate-y-0.5 cursor-pointer transition-colors"
            >
              R1
            </button>
          </div>

          {/* ABXY Diamond */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1 w-24 h-24 items-center justify-items-center">
            <div />
            <button
              type="button"
              onClick={() => onX55Action('X')}
              title="X: Đổi 12H / 24H (Màn hình chính) / Tác vụ phụ"
              className="w-8 h-8 rounded-full bg-[#080c1d] border border-cyan-400/40 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 active:scale-95 cursor-pointer"
            >
              X
            </button>
            <div />
            <button
              type="button"
              onClick={() => onX55Action('Y')}
              title="Y: Tùy chọn nhanh / Eco"
              className="w-8 h-8 rounded-full bg-[#080c1d] border border-emerald-400/40 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 cursor-pointer"
            >
              Y
            </button>
            <div />
            <button
              type="button"
              onClick={() => onX55Action('A')}
              title="A: Xác nhận / Bắt đầu / Chọn"
              className="w-8 h-8 rounded-full bg-[#080c1d] border border-fuchsia-400/45 text-xs font-bold text-fuchsia-300 hover:bg-fuchsia-500/20 active:scale-95 cursor-pointer"
            >
              A
            </button>
            <div />
            <button
              type="button"
              onClick={() => onX55Action('B')}
              title="B: Đổi 3 chế độ ẩn/hiện HUD (Màn hình chính) / Quay lại / Đóng"
              className="w-8 h-8 rounded-full bg-[#080c1d] border border-rose-400/40 text-xs font-bold text-rose-300 hover:bg-rose-500/20 active:scale-95 cursor-pointer"
            >
              B
            </button>
            <div />
          </div>

          {/* START + Brand */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => onX55Action('START')}
              title="START: Mở / Đóng Menu chính"
              style={{
                borderColor: `${theme.primaryHex}66`,
              }}
              className="px-3.5 py-1 rounded-full bg-[#080c1d] border hover:brightness-125 text-[10px] font-bold tracking-wider text-white active:scale-95 cursor-pointer transition-all"
            >
              START
            </button>
            <div className="text-[10px] font-semibold tracking-widest text-indigo-300/60">
              POWKIDDY X55
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
