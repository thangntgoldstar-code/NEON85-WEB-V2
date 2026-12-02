import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Gamepad2, Info, Keyboard, Music, Sparkles, X } from 'lucide-react';
import {
  ALARM_SOUND_OPTIONS,
  BACKDROP_STYLE_OPTIONS,
  CLOCK_STYLE_OPTIONS,
  NeonPalette,
  PALETTE_THEMES,
  X55Button,
} from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

type GuideTab = 'guide' | 'about';

interface X55GuideModalProps {
  open: boolean;
  onClose: () => void;
  palette: NeonPalette;
  buttonSound: boolean;
  modalPortal: HTMLElement | null;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

interface ControlRow {
  keys: string;
  desc: string;
}

const GLOBAL_CONTROLS: ControlRow[] = [
  { keys: 'L1 / R1', desc: 'Chuyển qua lại 6 chế độ (Đồng hồ, Lịch, Bấm giờ, Đếm lùi, Báo thức, Quốc tế)' },
  { keys: 'L2 / R2', desc: 'Đổi nhanh Phông nền (L2) và Tông màu neon (R2)' },
  { keys: 'START', desc: 'Mở / Đóng Menu Cài đặt chính' },
  { keys: 'SELECT', desc: 'Thoát ứng dụng (hiển thị hộp thoại xác nhận)' },
  { keys: 'Analog Trái', desc: 'Hoạt động như D-Pad để điều hướng & chỉnh số' },
];

const MODE_CONTROLS: Array<{ title: string; items: ControlRow[] }> = [
  {
    title: 'Màn hình Đồng hồ',
    items: [
      { keys: '← / →', desc: 'Đổi giữa 10 kiểu đồng hồ (tự động hiện thanh chọn rồi ẩn gọn)' },
      { keys: '↑', desc: 'Mở Thời tiết toàn màn hình trong suốt (X chọn vị trí, Y làm mới)' },
      { keys: '↓', desc: 'Mở nhanh Hướng dẫn phím & Giới thiệu (About)' },
      { keys: 'X', desc: 'Chuyển nhanh định dạng 12H / 24H' },
      { keys: 'B', desc: 'Chuyển 3 chế độ thanh điều khiển: Luôn hiện · Tự động ẩn · Luôn ẩn' },
      { keys: 'A / Y', desc: 'A bật/tắt Nhạc nền & Âm thanh phím · Y bật/tắt Tiết kiệm pin (Eco)' },
    ],
  },
  {
    title: 'Lịch Vạn Niên (Âm · Dương)',
    items: [
      { keys: '↑ ↓ ← →', desc: 'Di chuyển chọn ngày trên lịch tháng (tự động đổi tháng)' },
      { keys: 'X', desc: 'Chuyển nhanh sang tháng tiếp theo' },
      { keys: 'A hoặc Y', desc: 'Quay về ngày Hôm nay' },
      { keys: 'B', desc: 'Quay lại màn hình Đồng hồ' },
    ],
  },
  {
    title: 'Bấm giờ (Stopwatch)',
    items: [
      { keys: 'A', desc: 'Bắt đầu / Tạm dừng bấm giờ' },
      { keys: 'X', desc: 'Ghi vòng (Lap)' },
      { keys: 'Y', desc: 'Đặt lại về 00:00.00' },
      { keys: '↑ / ↓ · B', desc: '↑/↓ cuộn danh sách vòng · B quay lại màn hình Đồng hồ' },
    ],
  },
  {
    title: 'Đếm lùi (Timer)',
    items: [
      { keys: '↑ / ↓', desc: 'Tăng / Giảm 1 phút (khi đang dừng)' },
      { keys: '← / →', desc: 'Tăng / Giảm 10 giây (khi đang dừng)' },
      { keys: 'A', desc: 'Bắt đầu / Tạm dừng / Tắt chuông khi hết giờ' },
      { keys: 'X / Y / B', desc: 'X chọn chuông · Y đặt lại · B quay lại Đồng hồ' },
    ],
  },
  {
    title: 'Báo thức (Alarms)',
    items: [
      { keys: '↑ / ↓', desc: 'Di chuyển giữa các thẻ báo thức' },
      { keys: '← / →', desc: 'Chọn nút trên thẻ: Bật-Tắt ↔ Nghe thử ↔ Xóa' },
      { keys: 'A', desc: 'Thực hiện nút đang chọn trên thẻ báo thức' },
      { keys: 'X / B', desc: 'X tạo báo thức mới · B quay lại Đồng hồ (hoặc đóng bảng tạo)' },
    ],
  },
  {
    title: 'Giờ quốc tế & Bản đồ',
    items: [
      { keys: '↑ ↓ ← →', desc: 'Chọn thẻ thành phố (danh sách) hoặc nhảy theo hướng trên Bản đồ' },
      { keys: 'X', desc: 'Mở Bản đồ thế giới (hoặc mở Tìm kiếm khi đang ở Bản đồ)' },
      { keys: 'A', desc: 'Thêm thành phố đang chọn trên bản đồ / tìm kiếm' },
      { keys: 'Y / B', desc: 'Y xóa thành phố · B quay lại danh sách / Đồng hồ' },
    ],
  },
  {
    title: 'Menu Cài đặt & Thời tiết',
    items: [
      { keys: 'D-Pad (↑↓←→)', desc: 'Di chuyển ô chọn qua mọi tùy chọn trong menu / danh sách vị trí' },
      { keys: 'A', desc: 'Chọn / Bật-Tắt mục đang được tô sáng' },
      { keys: 'X / Y (Thời tiết)', desc: 'X mở danh sách chọn vị trí · Y làm mới dự báo 5 ngày' },
      { keys: 'B hoặc START', desc: 'Đóng menu / màn hình hiện tại' },
    ],
  },
];

const tabSlideVariants = {
  enter: (dir: number) => ({
    x: dir >= 0 ? 34 : -34,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir: number) => ({
    x: dir >= 0 ? -34 : 34,
    opacity: 0,
  }),
};

export const X55GuideModal: React.FC<X55GuideModalProps> = ({
  open,
  onClose,
  palette,
  buttonSound,
  modalPortal,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<GuideTab>('guide');
  const [tabDir, setTabDir] = useState<1 | -1>(1);

  useEffect(() => {
    if (open) {
      setActiveTab('guide');
      setTabDir(1);
    }
  }, [open]);

  const switchTab = useCallback(
    (nextTab: GuideTab, dir?: 1 | -1) => {
      if (nextTab === activeTab) return;
      if (buttonSound) synthAudio.playUiTick();
      setTabDir(dir ?? (nextTab === 'about' ? 1 : -1));
      setActiveTab(nextTab);
      if (scrollRef.current) {
        scrollRef.current.scrollTo({ top: 0 });
      }
    },
    [activeTab, buttonSound]
  );

  useEffect(() => {
    if (!onRegisterX55) return;
    if (!open) {
      onRegisterX55(null);
      return;
    }

    const handler = (btn: X55Button): boolean => {
      if (btn === 'LEFT' || btn === 'RIGHT') {
        const dir: 1 | -1 = btn === 'RIGHT' ? 1 : -1;
        const nextTab: GuideTab = activeTab === 'guide' ? 'about' : 'guide';
        switchTab(nextTab, dir);
        return true;
      }
      if (btn === 'UP') {
        scrollRef.current?.scrollBy({ top: -120, behavior: 'smooth' });
        return true;
      }
      if (btn === 'DOWN') {
        scrollRef.current?.scrollBy({ top: 120, behavior: 'smooth' });
        return true;
      }
      if (btn === 'A' || btn === 'B' || btn === 'SELECT' || btn === 'START') {
        if (buttonSound) synthAudio.playUiTick();
        onClose();
        return true;
      }
      return true;
    };

    onRegisterX55(handler);
    return () => onRegisterX55(null);
  }, [open, activeTab, switchTab, onClose, buttonSound, onRegisterX55]);

  const paletteCount = Object.keys(PALETTE_THEMES).length;

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          key="x55-guide-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/42 backdrop-blur-[2px]"
        >
          <motion.div
            key="x55-guide-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              borderColor: `${theme.primaryHex}66`,
              boxShadow: `0 18px 54px rgba(2,5,21,0.68), 0 0 36px ${theme.primaryHex}22, inset 0 1px 0 rgba(255,255,255,0.12)`,
            }}
            className="w-full max-w-3xl max-h-[600px] flex flex-col rounded-2xl bg-[#08113d]/48 border p-5 backdrop-blur-[10px]"
          >
            {/* Header + Tab Switcher */}
            <div className="flex flex-col gap-3 border-b border-indigo-300/20 pb-3 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${theme.primaryHex}28`,
                      border: `1px solid ${theme.primaryHex}88`,
                    }}
                  >
                    {activeTab === 'guide' ? (
                      <Gamepad2 className="w-5 h-5" style={{ color: theme.primaryHex }} />
                    ) : (
                      <Info className="w-5 h-5" style={{ color: theme.primaryHex }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white leading-tight truncate">
                      {activeTab === 'guide'
                        ? 'Hướng dẫn điều khiển Powkiddy X55'
                        : 'Giới thiệu NEON85 · X55 Desk Clock'}
                    </h3>
                    <p className="text-xs text-indigo-200/75 truncate">
                      {activeTab === 'guide'
                        ? 'Toàn bộ màn hình & menu đều hỗ trợ D-Pad, A/B/X/Y, L1/L2, R1/R2, SELECT & START'
                        : 'Ứng dụng đồng hồ & tiện ích tối ưu cho màn hình 1280×720 của Powkiddy X55'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng hướng dẫn"
                  className="p-2 rounded-xl text-indigo-200 hover:text-white hover:bg-[#111f66]/55 cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Smooth Interactive Tabs (D-Pad Left/Right or Touch/Mouse) */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#070f36]/48 border border-indigo-300/20 backdrop-blur-[6px]">
                  <button
                    type="button"
                    onClick={() => switchTab('guide', -1)}
                    className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeTab === 'guide' ? 'text-white' : 'text-indigo-200/75 hover:text-white'
                    }`}
                  >
                    {activeTab === 'guide' && (
                      <motion.span
                        layoutId="x55-guide-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        style={{
                          background: `linear-gradient(135deg, ${theme.primaryHex}52, ${theme.secondaryHex}44)`,
                          border: `1px solid ${theme.primaryHex}b5`,
                          boxShadow: `0 0 16px ${theme.primaryHex}35`,
                        }}
                        className="absolute inset-0 rounded-lg"
                      />
                    )}
                    <Gamepad2 className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">Hướng dẫn phím</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => switchTab('about', 1)}
                    className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeTab === 'about' ? 'text-white' : 'text-indigo-200/75 hover:text-white'
                    }`}
                  >
                    {activeTab === 'about' && (
                      <motion.span
                        layoutId="x55-guide-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        style={{
                          background: `linear-gradient(135deg, ${theme.primaryHex}52, ${theme.secondaryHex}44)`,
                          border: `1px solid ${theme.primaryHex}b5`,
                          boxShadow: `0 0 16px ${theme.primaryHex}35`,
                        }}
                        className="absolute inset-0 rounded-lg"
                      />
                    )}
                    <Info className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">About</span>
                  </button>
                </div>

                <span className="text-[11px] text-indigo-200/70">
                  D-Pad ← / → để chuyển tab mượt mà
                </span>
              </div>
            </div>

            {/* Scrollable Tab Viewport */}
            <div ref={scrollRef} className="mt-3.5 flex-1 overflow-y-auto overflow-x-hidden neon-scroll pr-1.5">
              <AnimatePresence mode="wait" custom={tabDir}>
                {activeTab === 'guide' ? (
                  <motion.div
                    key="tab-guide"
                    custom={tabDir}
                    variants={tabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    {/* Global Controls */}
                    <div className="rounded-xl bg-[#0b164d]/36 border border-indigo-300/20 p-3.5">
                      <div
                        className="text-xs font-bold uppercase tracking-wider mb-2.5"
                        style={{ color: theme.accentHex }}
                      >
                        Phím dùng chung trên mọi màn hình
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {GLOBAL_CONTROLS.map((row) => (
                          <div
                            key={row.keys}
                            className="flex items-start gap-2.5 px-2.5 py-2 rounded-lg bg-[#08113d]/42 border border-indigo-300/14"
                          >
                            <span
                              className="font-clock text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap"
                              style={{
                                backgroundColor: `${theme.primaryHex}2a`,
                                border: `1px solid ${theme.primaryHex}77`,
                                color: '#ffffff',
                              }}
                            >
                              {row.keys}
                            </span>
                            <span className="text-xs text-indigo-100/90 leading-snug">{row.desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Per-Screen Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {MODE_CONTROLS.map((section) => (
                        <div
                          key={section.title}
                          className="rounded-xl bg-[#0b164d]/32 border border-indigo-300/18 p-3.5 space-y-2"
                        >
                          <div className="text-xs font-bold tracking-wide" style={{ color: theme.primaryHex }}>
                            {section.title}
                          </div>
                          <div className="space-y-1.5">
                            {section.items.map((item) => (
                              <div key={item.keys} className="flex items-start gap-2 text-xs">
                                <span className="font-mono-num font-bold text-white bg-[#132370]/65 border border-indigo-300/25 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                                  {item.keys}
                                </span>
                                <span className="text-indigo-100/85 leading-snug">{item.desc}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Keyboard Fallback */}
                    <div className="rounded-xl bg-[#0b164d]/28 border border-indigo-300/16 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-indigo-200/85">
                      <Keyboard className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                      <span>
                        Bàn phím PC: <b>Mũi tên</b> = D-Pad · <b>Enter/Space</b> = A · <b>Esc/Backspace</b> = B ·{' '}
                        <b>X / Y</b> = X / Y · <b>Q / E</b> = L1 / R1 · <b>1 / 2</b> = L2 / R2 · <b>Tab</b> = SELECT ·{' '}
                        <b>M</b> = START
                      </span>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="tab-about"
                    custom={tabDir}
                    variants={tabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div className="rounded-xl bg-[#0b164d]/36 border border-indigo-300/20 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <Sparkles className="w-4 h-4" style={{ color: theme.primaryHex }} />
                        <span>NEON85 — Đồng hồ & Tiện ích Powkiddy X55</span>
                      </div>
                      <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
                        Ứng dụng đồng hồ để bàn phong cách ánh sáng chuyển động, thiết kế chuẩn tỉ lệ 16:9 (1280×720) cho máy chơi game cầm tay{' '}
                        <span className="font-semibold text-white">Powkiddy X55</span> (ROCKNIX / PortMaster), hỗ trợ trọn vẹn phím vật lý, chuột và màn hình cảm ứng.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#0b164d]/32 border border-indigo-300/18 p-3.5 space-y-1.5 text-xs text-indigo-100/85">
                        <div className="font-bold text-white mb-1" style={{ color: theme.primaryHex }}>
                          Hiển thị & Đồ họa
                        </div>
                        <div>· {CLOCK_STYLE_OPTIONS.length} kiểu mặt đồng hồ (Neon 80s, Thanh Sáng Rơi, Thủy Tinh, Tối Giản...)</div>
                        <div>· {BACKDROP_STYLE_OPTIONS.length} phông nền động kèm nhạc nền tổng hợp Web Audio riêng</div>
                        <div>· {paletteCount} bảng màu chuyển sắc mượt & chế độ Tiết kiệm pin (Eco)</div>
                        <div>· Tùy chọn 3 chế độ thanh điều khiển: Luôn hiện · Tự động ẩn · Luôn ẩn</div>
                      </div>

                      <div className="rounded-xl bg-[#0b164d]/32 border border-indigo-300/18 p-3.5 space-y-1.5 text-xs text-indigo-100/85">
                        <div className="font-bold text-white mb-1" style={{ color: theme.accentHex }}>
                          Tiện ích tích hợp
                        </div>
                        <div>· Lịch Vạn Niên Âm · Dương Việt Nam chuẩn xác kèm Can Chi & ngày lễ</div>
                        <div>· Thời tiết toàn màn hình trong suốt kèm dự báo 5 ngày từ Open-Meteo</div>
                        <div>· Bấm giờ & Đếm lùi chạy nền ngay cả khi quay về Đồng hồ</div>
                        <div>· Báo thức đa âm thanh & Giờ quốc tế trên Bản đồ thế giới</div>
                      </div>
                    </div>

                    {/* Custom Music & Alarm Audio Folder Reference */}
                    <div className="rounded-xl bg-[#0b164d]/34 border border-indigo-300/20 p-3.5 space-y-2.5 text-xs text-indigo-100/85">
                      <div className="flex items-center gap-2 font-bold text-white">
                        <Music className="w-4 h-4 shrink-0" style={{ color: theme.secondaryHex }} />
                        <span>Tự thay nhạc nền & chuông báo thức (.mp3 / .ogg / .wav / .m4a)</span>
                      </div>
                      <p className="text-indigo-200/80 leading-relaxed">
                        Chép file âm thanh vào thư mục <b className="text-white">audio/music/</b> hoặc{' '}
                        <b className="text-white">audio/alarms/</b> đặt trùng tên mã bên dưới. Nếu không có file rời, app tự dùng nhạc Synth mặc định.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-[#08113d]/42 border border-indigo-300/14 p-2.5 space-y-1">
                          <div className="font-semibold text-white mb-1" style={{ color: theme.primaryHex }}>
                            Nhạc nền (audio/music/*.mp3)
                          </div>
                          {BACKDROP_STYLE_OPTIONS.map((bg) => (
                            <div key={bg.id} className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-white">{bg.id}.mp3</span>
                              <span className="text-indigo-200/75 truncate">{bg.label}</span>
                            </div>
                          ))}
                        </div>
                        <div className="rounded-lg bg-[#08113d]/42 border border-indigo-300/14 p-2.5 space-y-1">
                          <div className="font-semibold text-white mb-1" style={{ color: theme.accentHex }}>
                            Chuông báo thức (audio/alarms/*.mp3)
                          </div>
                          {ALARM_SOUND_OPTIONS.map((snd) => (
                            <div key={snd.id} className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-white">{snd.id}.mp3</span>
                              <span className="text-indigo-200/75 truncate">{snd.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="mt-3 pt-2.5 border-t border-indigo-300/18 flex items-center justify-between text-xs text-indigo-200/75 shrink-0">
              <span>← / → đổi tab · ↑ / ↓ cuộn nội dung · A / B / START để đóng</span>
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
                  border: `1px solid ${theme.primaryHex}b5`,
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-xl font-semibold text-white cursor-pointer"
              >
                Đóng (B)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return modalPortal ? createPortal(content, modalPortal) : content;
};

