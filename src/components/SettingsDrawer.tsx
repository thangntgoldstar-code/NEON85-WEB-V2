import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BatteryCharging,
  Clock,
  Eye,
  EyeOff,
  Gamepad2,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Monitor,
  Palette,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  BACKDROP_STYLE_OPTIONS,
  CLOCK_STYLE_OPTIONS,
  ClockSettings,
  HudVisibilityMode,
  NeonPalette,
  PALETTE_THEMES,
  X55Button,
} from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenGuide: () => void;
  settings: ClockSettings;
  modalPortal: HTMLElement | null;
  onUpdate: (patch: Partial<ClockSettings>) => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

interface DrawerNavItem {
  id: string;
  section: 'hud' | 'clock' | 'backdrop' | 'palette' | 'toggles' | 'guide';
  cols: 1 | 2 | 3;
  onActivate: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  onOpenGuide,
  settings,
  modalPortal,
  onUpdate,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(settings.palette);
  const [focusIdx, setFocusIdx] = useState<number>(0);
  const [dpadActive, setDpadActive] = useState<boolean>(false);
  const [scrollSignal, setScrollSignal] = useState<number>(0);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const navItemsRef = useRef<DrawerNavItem[]>([]);

  const update = (patch: Partial<ClockSettings>) => {
    if (settings.buttonSound) synthAudio.playUiTick();
    onUpdate(patch);
  };

  const paletteKeys = useMemo(() => Object.keys(PALETTE_THEMES) as NeonPalette[], []);

  // Build ordered navigable items matching visual layout for crisp D-Pad navigation
  const navItems = useMemo<DrawerNavItem[]>(() => {
    const items: DrawerNavItem[] = [];

    // 0. HUD Control Bar Visibility (3-col grid at very top)
    const hudModes: HudVisibilityMode[] = ['always', 'auto', 'hidden'];
    hudModes.forEach((hm) => {
      items.push({
        id: `hud-${hm}`,
        section: 'hud',
        cols: 3,
        onActivate: () =>
          update({
            hudMode: hm,
            ambientHudHidden: hm === 'hidden',
          }),
      });
    });

    // 1. Clock Styles (2-col grid)
    CLOCK_STYLE_OPTIONS.forEach((st) => {
      items.push({
        id: `clock-${st.id}`,
        section: 'clock',
        cols: 2,
        onActivate: () => update({ clockStyle: st.id }),
      });
    });

    // 2. Backdrops (2-col grid) + Auto Backdrop (full row)
    BACKDROP_STYLE_OPTIONS.forEach((bg) => {
      items.push({
        id: `bg-${bg.id}`,
        section: 'backdrop',
        cols: 2,
        onActivate: () => update({ autoBackdrop: false, backdropStyle: bg.id }),
      });
    });
    items.push({
      id: 'bg-auto',
      section: 'backdrop',
      cols: 1,
      onActivate: () => update({ autoBackdrop: !settings.autoBackdrop }),
    });

    // 3. Palettes (2-col grid) + Auto Palette (full row)
    paletteKeys.forEach((key) => {
      items.push({
        id: `pal-${key}`,
        section: 'palette',
        cols: 2,
        onActivate: () => update({ autoPalette: false, palette: key }),
      });
    });
    items.push({
      id: 'pal-auto',
      section: 'palette',
      cols: 1,
      onActivate: () => update({ autoPalette: !settings.autoPalette }),
    });

    // 4. Toggles (1-col list)
    items.push(
      {
        id: 'tog-24h',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ is24Hour: !settings.is24Hour }),
      },
      {
        id: 'tog-sec',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ showSeconds: !settings.showSeconds }),
      },
      {
        id: 'tog-eco',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ ecoMode: !settings.ecoMode }),
      },
      {
        id: 'tog-crt',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ scanlines: !settings.scanlines }),
      },
      {
        id: 'tog-sound',
        section: 'toggles',
        cols: 1,
        onActivate: () => {
          const next = !settings.buttonSound;
          if (next) synthAudio.unlock();
          update({ buttonSound: next });
        },
      },
      {
        id: 'tog-xbox',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ xboxLayout: !settings.xboxLayout }),
      },
      {
        id: 'tog-x55',
        section: 'toggles',
        cols: 1,
        onActivate: () => update({ x55Frame: !settings.x55Frame }),
      }
    );

    // 5. Guide & About buttons at the very bottom of Main Menu
    items.push({
      id: 'guide-btn',
      section: 'guide',
      cols: 1,
      onActivate: () => {
        if (settings.buttonSound) synthAudio.playUiTick();
        onOpenGuide();
      },
    });
    items.push({
      id: 'about-btn',
      section: 'guide',
      cols: 1,
      onActivate: () => {
        if (settings.buttonSound) synthAudio.playUiTick();
        setAboutOpen(true);
      },
    });

    return items;
  }, [settings, paletteKeys, onOpenGuide]);

  navItemsRef.current = navItems;

  // Reset focus when opened (do NOT auto-scroll away from user's manual scroll)
  useEffect(() => {
    if (open) {
      setFocusIdx(0);
      setDpadActive(false);
    } else {
      setAboutOpen(false);
      setDpadActive(false);
    }
  }, [open]);

  // Scroll focused item into view ONLY when user navigates via X55 D-Pad/keyboard
  useEffect(() => {
    if (!open || scrollSignal === 0) return;
    const item = navItemsRef.current[focusIdx];
    if (!item) return;
    const el = itemRefs.current[item.id];
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, focusIdx, scrollSignal]);

  // Register X55 D-Pad & button handler while drawer is open
  useEffect(() => {
    if (!onRegisterX55) return;
    if (!open) {
      onRegisterX55(null);
      return;
    }

    const handler = (btn: X55Button): boolean => {
      if (aboutOpen) {
        if (btn === 'A' || btn === 'B' || btn === 'START') {
          if (settings.buttonSound) synthAudio.playUiTick();
          setAboutOpen(false);
          return true;
        }
        return true;
      }

      const items = navItemsRef.current;
      const current = items[focusIdx];
      if (!current) return false;

      if (btn === 'UP') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setDpadActive(true);
        setFocusIdx((prev) => {
          const cur = items[prev];
          if (!cur) return 0;
          if (cur.cols > 1) {
            const upIdx = prev - cur.cols;
            if (upIdx >= 0 && items[upIdx]?.section === cur.section && items[upIdx]?.cols === cur.cols) {
              return upIdx;
            }
            let j = prev;
            while (j >= 0 && items[j]?.section === cur.section && items[j]?.cols === cur.cols) j--;
            return Math.max(0, j);
          }
          return Math.max(0, prev - 1);
        });
        setScrollSignal((s) => s + 1);
        return true;
      }
      if (btn === 'DOWN') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setDpadActive(true);
        setFocusIdx((prev) => {
          const cur = items[prev];
          if (!cur) return 0;
          if (cur.cols > 1) {
            const downIdx = prev + cur.cols;
            if (downIdx < items.length && items[downIdx]?.section === cur.section && items[downIdx]?.cols === cur.cols) {
              return downIdx;
            }
            let j = prev;
            while (j < items.length && items[j]?.section === cur.section && items[j]?.cols === cur.cols) j++;
            return Math.min(items.length - 1, j);
          }
          return Math.min(items.length - 1, prev + 1);
        });
        setScrollSignal((s) => s + 1);
        return true;
      }
      if (btn === 'LEFT') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setDpadActive(true);
        setFocusIdx((prev) => Math.max(0, prev - 1));
        setScrollSignal((s) => s + 1);
        return true;
      }
      if (btn === 'RIGHT') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setDpadActive(true);
        setFocusIdx((prev) => Math.min(items.length - 1, prev + 1));
        setScrollSignal((s) => s + 1);
        return true;
      }
      if (btn === 'A') {
        current.onActivate();
        return true;
      }
      if (btn === 'B' || btn === 'START') {
        if (settings.buttonSound) synthAudio.playUiTick();
        onClose();
        return true;
      }
      if (btn === 'SELECT') {
        if (settings.buttonSound) synthAudio.playUiTick();
        onOpenGuide();
        return true;
      }
      return false;
    };

    onRegisterX55(handler);
    return () => onRegisterX55(null);
  }, [open, aboutOpen, focusIdx, settings.buttonSound, onClose, onOpenGuide, onRegisterX55]);

  const focusedId = navItems[focusIdx]?.id;
  const activeCardStyle: React.CSSProperties = {
    backgroundColor: `${theme.primaryHex}38`,
    borderColor: `${theme.primaryHex}b5`,
    color: '#ffffff',
    boxShadow: `0 0 14px ${theme.primaryHex}2e`,
  };
  const focusRingStyle = (id: string) =>
    dpadActive && focusedId === id
      ? {
          outline: '2px solid rgba(255, 255, 255, 0.88)',
          outlineOffset: '1px',
        }
      : undefined;

  const setRef = (id: string) => (el: HTMLElement | null) => {
    itemRefs.current[id] = el;
  };

  const drawerContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          key="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-auto absolute inset-0 z-50 flex justify-end bg-[#020515]/38 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            key="settings-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => {
              e.stopPropagation();
              if (dpadActive) setDpadActive(false);
            }}
            style={{ borderColor: `${theme.primaryHex}55` }}
            className="w-full max-w-md h-full bg-[#08113d]/48 border-l p-5 overflow-y-auto neon-scroll flex flex-col gap-5 shadow-[0_16px_48px_rgba(2,5,21,0.6),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-[10px]"
          >
            <div className="flex items-center justify-between border-b border-indigo-300/20 pb-3.5">
              <div>
                <h2 className="text-lg font-bold text-white tracking-wide">Menu chính & Tùy chỉnh</h2>
                <p className="text-[11px] text-indigo-200/70">D-Pad chọn · A xác nhận · B/START đóng</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng cài đặt"
                className="p-2 rounded-xl text-indigo-200 hover:text-white hover:bg-[#111f66]/55 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 0. Control Bar Visibility Mode (3 Modes — First Section of Menu) */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200/85 mb-2">
                {settings.hudMode === 'hidden' ? (
                  <EyeOff className="w-4 h-4" style={{ color: theme.primaryHex }} />
                ) : (
                  <Eye className="w-4 h-4" style={{ color: theme.primaryHex }} />
                )}
                <span>Hiển thị thanh điều khiển</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'always', label: 'Luôn hiện', desc: 'Giữ toàn bộ thanh' },
                    { id: 'auto', label: 'Tự động ẩn', desc: 'Ẩn thanh phụ sau vài giây' },
                    { id: 'hidden', label: 'Luôn ẩn', desc: 'Chế độ trưng bày' },
                  ] as const
                ).map((opt) => {
                  const active = (settings.hudMode ?? (settings.ambientHudHidden ? 'hidden' : 'auto')) === opt.id;
                  const navId = `hud-${opt.id}`;
                  return (
                    <button
                      ref={setRef(navId)}
                      key={opt.id}
                      type="button"
                      title={opt.desc}
                      onClick={() =>
                        update({
                          hudMode: opt.id,
                          ambientHudHidden: opt.id === 'hidden',
                        })
                      }
                      style={{
                        ...(active ? activeCardStyle : {}),
                        ...focusRingStyle(navId),
                      }}
                      className={`py-2.5 px-2 rounded-xl text-center border backdrop-blur-[4px] transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'bg-[#0b164d]/32 text-indigo-100 border-indigo-300/20 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div className="text-[10px] text-indigo-200/70 mt-0.5 leading-tight truncate">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1. Clock Styles */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200/85 mb-2">
                <Clock className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <span>Kiểu hiển thị đồng hồ ({CLOCK_STYLE_OPTIONS.length} kiểu)</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CLOCK_STYLE_OPTIONS.map((st) => {
                  const active = settings.clockStyle === st.id;
                  const navId = `clock-${st.id}`;
                  return (
                    <button
                      ref={setRef(navId)}
                      key={st.id}
                      type="button"
                      onClick={() => update({ clockStyle: st.id })}
                      style={{
                        ...(active ? activeCardStyle : {}),
                        ...focusRingStyle(navId),
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold text-left border backdrop-blur-[4px] transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'bg-[#0b164d]/32 text-indigo-100 border-indigo-300/20 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Graphic Backdrops + Auto 30s */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200/85 mb-2">
                <ImageIcon className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <span>Phông nền & Đồ họa động</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BACKDROP_STYLE_OPTIONS.map((bg) => {
                  const active = !settings.autoBackdrop && settings.backdropStyle === bg.id;
                  const navId = `bg-${bg.id}`;
                  return (
                    <button
                      ref={setRef(navId)}
                      key={bg.id}
                      type="button"
                      onClick={() => update({ autoBackdrop: false, backdropStyle: bg.id })}
                      title={bg.desc}
                      style={{
                        ...(active ? activeCardStyle : {}),
                        ...focusRingStyle(navId),
                      }}
                      className={`px-3 py-2 rounded-xl border text-left backdrop-blur-[4px] transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{bg.label}</div>
                      <div className="text-[10px] text-indigo-200/70 truncate">{bg.desc}</div>
                    </button>
                  );
                })}

                <button
                  ref={setRef('bg-auto')}
                  type="button"
                  onClick={() => update({ autoBackdrop: !settings.autoBackdrop })}
                  title="Tự động chuyển mượt sang phông nền tiếp theo mỗi 30 giây"
                  style={{
                    ...(settings.autoBackdrop ? activeCardStyle : {}),
                    ...focusRingStyle('bg-auto'),
                  }}
                  className={`col-span-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left backdrop-blur-[4px] transition-colors cursor-pointer ${
                    settings.autoBackdrop
                      ? ''
                      : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                  }`}
                >
                  <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 ${settings.autoBackdrop ? 'animate-spin' : ''}`}
                      style={{
                        color: theme.primaryHex,
                        animationDuration: '6s',
                      }}
                    />
                    <span>Tự động chuyển phông nền (30s)</span>
                  </div>
                  <div className="text-[10px] text-indigo-200/70 shrink-0 pl-2">Chuyển mượt</div>
                </button>
              </div>
            </div>

            {/* 3. Neon Color Palettes + Auto 10s */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200/85 mb-2">
                <Palette className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <span>Phong cách màu sắc ({paletteKeys.length} tông màu)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {paletteKeys.map((key) => {
                  const item = PALETTE_THEMES[key];
                  const active = !settings.autoPalette && settings.palette === key;
                  const navId = `pal-${key}`;
                  return (
                    <button
                      ref={setRef(navId)}
                      key={key}
                      type="button"
                      onClick={() => update({ autoPalette: false, palette: key })}
                      style={{
                        ...(active ? activeCardStyle : {}),
                        ...focusRingStyle(navId),
                      }}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl border backdrop-blur-[4px] transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                      }`}
                    >
                      <span className="text-xs font-medium truncate pr-2">{item.name}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.primaryHex }} />
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.accentHex }} />
                      </div>
                    </button>
                  );
                })}

                <button
                  ref={setRef('pal-auto')}
                  type="button"
                  onClick={() => update({ autoPalette: !settings.autoPalette })}
                  style={{
                    ...(settings.autoPalette ? activeCardStyle : {}),
                    ...focusRingStyle('pal-auto'),
                  }}
                  className={`col-span-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl border backdrop-blur-[4px] transition-colors cursor-pointer ${
                    settings.autoPalette
                      ? ''
                      : 'bg-[#0b164d]/32 border-indigo-300/20 text-indigo-100 hover:bg-[#132370]/46 hover:border-indigo-200/38'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 ${settings.autoPalette ? 'animate-spin' : ''}`}
                      style={{
                        color: theme.primaryHex,
                        animationDuration: '4s',
                      }}
                    />
                    <span className="text-xs font-semibold">Tự động chuyển màu sắc (10s)</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-pink-400" />
                    <span className="w-2 h-2 rounded-full bg-sky-400" />
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                </button>
              </div>
            </div>

            {/* 4. Toggle Switches */}
            <div className="space-y-2">
              <ToggleRow
                rowRef={setRef('tog-24h')}
                focusStyle={focusRingStyle('tog-24h')}
                icon={<Clock className="w-4 h-4" style={{ color: theme.accentHex }} />}
                label="Định dạng 24 giờ"
                description="Tắt để hiển thị AM / PM (12 giờ)"
                checked={settings.is24Hour}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ is24Hour: val })}
              />

              <ToggleRow
                rowRef={setRef('tog-sec')}
                focusStyle={focusRingStyle('tog-sec')}
                icon={<Sparkles className="w-4 h-4" style={{ color: theme.primaryHex }} />}
                label="Hiển thị giây"
                description="Kim giây quét mượt hoặc số giây"
                checked={settings.showSeconds}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ showSeconds: val })}
              />

              <ToggleRow
                rowRef={setRef('tog-eco')}
                focusStyle={focusRingStyle('tog-eco')}
                icon={<BatteryCharging className="w-4 h-4 text-emerald-300" />}
                label="Tiết kiệm pin tối ưu (Eco)"
                description="Giảm độ sáng neon và tạm dừng hiệu ứng nền"
                checked={settings.ecoMode}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ ecoMode: val })}
              />

              <ToggleRow
                rowRef={setRef('tog-crt')}
                focusStyle={focusRingStyle('tog-crt')}
                icon={<Monitor className="w-4 h-4 text-indigo-300" />}
                label="Vân quét CRT hoài cổ"
                description="Lớp phủ màn hình retro thập niên 80"
                checked={settings.scanlines}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ scanlines: val })}
              />

              <ToggleRow
                rowRef={setRef('tog-sound')}
                focusStyle={focusRingStyle('tog-sound')}
                icon={<Volume2 className="w-4 h-4" style={{ color: theme.accentHex }} />}
                label="Âm thanh phím & Nhạc nền"
                description="Tiếng phím bấm và nhạc nền theo từng phông nền"
                checked={settings.buttonSound}
                accentColor={theme.primaryHex}
                onChange={(val) => {
                  if (val) synthAudio.unlock();
                  update({ buttonSound: val });
                }}
              />

              <ToggleRow
                rowRef={setRef('tog-xbox')}
                focusStyle={focusRingStyle('tog-xbox')}
                icon={<Gamepad2 className="w-4 h-4" style={{ color: theme.primaryHex }} />}
                label="Đảo nút tay cầm kiểu Xbox"
                description="Mặc định chuẩn X55 (A phải, B dưới). Bật nếu dùng tay cầm Xbox"
                checked={Boolean(settings.xboxLayout)}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ xboxLayout: val })}
              />

              <ToggleRow
                rowRef={setRef('tog-x55')}
                focusStyle={focusRingStyle('tog-x55')}
                icon={<Gamepad2 className="w-4 h-4" style={{ color: theme.secondaryHex }} />}
                label="Khung máy Powkiddy X55 (1280×720)"
                description="Hiển thị chuẩn tỉ lệ màn hình máy cầm tay X55"
                checked={settings.x55Frame}
                accentColor={theme.primaryHex}
                onChange={(val) => update({ x55Frame: val })}
              />
            </div>

            {/* 5. X55 Control Guide & About Entries at Bottom of Main Menu */}
            <div className="space-y-2 shrink-0 pt-2 border-t border-indigo-300/18">
              <button
                ref={setRef('guide-btn')}
                type="button"
                onClick={() => {
                  if (settings.buttonSound) synthAudio.playUiTick();
                  onOpenGuide();
                }}
                style={{
                  ...focusRingStyle('guide-btn'),
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0b164d]/32 hover:bg-[#132370]/46 border border-indigo-300/20 hover:border-indigo-200/38 backdrop-blur-[4px] text-left transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <HelpCircle className="w-4 h-4 shrink-0" style={{ color: theme.primaryHex }} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white">Hướng dẫn nút bấm X55</div>
                    <div className="text-[10px] text-indigo-200/75 truncate">
                      Xem toàn bộ chức năng D-Pad, XYAB, L1/L2, R1/R2, SELECT & START
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-indigo-200/70 shrink-0">Chi tiết</span>
              </button>

              <button
                ref={setRef('about-btn')}
                type="button"
                onClick={() => {
                  if (settings.buttonSound) synthAudio.playUiTick();
                  setAboutOpen(true);
                }}
                style={{
                  ...focusRingStyle('about-btn'),
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0b164d]/32 hover:bg-[#132370]/46 border border-indigo-300/20 hover:border-indigo-200/38 backdrop-blur-[4px] text-left transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Info className="w-4 h-4 shrink-0" style={{ color: theme.primaryHex }} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white">Giới thiệu (About)</div>
                    <div className="text-[10px] text-indigo-200/75 truncate">
                      Thông tin ứng dụng NEON85 · Đồng hồ & Tiện ích Powkiddy X55
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-indigo-200/70 shrink-0">Chi tiết</span>
              </button>
            </div>
          </motion.div>

          {/* About Modal Overlay */}
          <AnimatePresence>
            {aboutOpen && (
              <motion.div
                key="about-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setAboutOpen(false);
                }}
                className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/55 backdrop-blur-[4px]"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 12 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    borderColor: `${theme.primaryHex}66`,
                    boxShadow: `0 18px 54px rgba(2,5,21,0.68), 0 0 36px ${theme.primaryHex}22, inset 0 1px 0 rgba(255,255,255,0.12)`,
                  }}
                  className="w-full max-w-lg rounded-2xl bg-[#08113d]/80 border p-6 backdrop-blur-[12px] space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-indigo-300/20 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center"
                        style={{
                          backgroundColor: `${theme.primaryHex}28`,
                          border: `1px solid ${theme.primaryHex}88`,
                        }}
                      >
                        <Info className="w-5 h-5" style={{ color: theme.primaryHex }} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white leading-tight">NEON85 · X55 Desk Clock</h3>
                        <p className="text-xs text-indigo-200/75">
                          Đồng hồ & Tiện ích tối ưu cho Powkiddy X55 (1280×720)
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAboutOpen(false)}
                      aria-label="Đóng giới thiệu"
                      className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-[#111f66]/55 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-3 text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
                    <p>
                      Ứng dụng đồng hồ để bàn phong cách ánh sáng chuyển động, thiết kế riêng cho màn hình 16:9 của máy cầm tay{' '}
                      <span className="font-semibold text-white">Powkiddy X55</span> và điều khiển hoàn toàn bằng nút bấm vật lý.
                    </p>
                    <div className="rounded-xl bg-[#0b164d]/45 border border-indigo-300/18 p-3.5 space-y-1.5 text-xs">
                      <div className="font-bold text-white mb-1">Tính năng nổi bật</div>
                      <div>· {CLOCK_STYLE_OPTIONS.length} kiểu mặt đồng hồ (Số Neon, Thanh Sáng Rơi, Kính Mờ, Thủy Tinh...)</div>
                      <div>· {BACKDROP_STYLE_OPTIONS.length} phông nền đồ họa động kèm nhạc nền tổng hợp riêng</div>
                      <div>· {paletteKeys.length} bảng màu chuyển sắc & chế độ Tiết kiệm pin (Eco)</div>
                      <div>· Lịch Vạn Niên Âm · Dương Việt Nam chuẩn xác & Can Chi từng ngày</div>
                      <div>· Thời tiết toàn màn hình kèm dự báo 5 ngày từ Open-Meteo</div>
                      <div>· Bấm giờ, Đếm lùi, Báo thức tùy chỉnh & Giờ quốc tế trên Bản đồ thế giới</div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-indigo-300/18 flex items-center justify-between text-xs text-indigo-200/75">
                    <span>Nhấn A hoặc B để quay lại menu</span>
                    <button
                      type="button"
                      onClick={() => setAboutOpen(false)}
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
        </motion.div>
      )}
    </AnimatePresence>
  );

  return modalPortal ? createPortal(drawerContent, modalPortal) : drawerContent;
};

interface ToggleRowProps {
  rowRef?: (el: HTMLElement | null) => void;
  focusStyle?: React.CSSProperties;
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  accentColor: string;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  rowRef,
  focusStyle,
  icon,
  label,
  description,
  checked,
  accentColor,
  onChange,
}) => (
  <div
    ref={rowRef}
    style={focusStyle}
    onClick={() => onChange(!checked)}
    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0b164d]/32 hover:bg-[#132370]/46 border border-indigo-300/20 hover:border-indigo-200/38 backdrop-blur-[4px] cursor-pointer transition-colors"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-white">{label}</div>
        <div className="text-[11px] text-indigo-200/75 leading-snug">{description}</div>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      style={checked ? { backgroundColor: `${accentColor}cc` } : undefined}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center cursor-pointer ${
        checked ? 'justify-end' : 'bg-[#0b164d]/45 backdrop-blur-[4px] border border-indigo-300/28 justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
    </button>
  </div>
);
