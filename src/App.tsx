import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlarmClock,
  Battery,
  BatteryCharging,
  BatteryLow,
  BatteryMedium,
  BellRing,
  Calendar,
  Clock,
  Globe,
  Hourglass,
  Layers,
  Leaf,
  Palette,
  Power,
  SlidersHorizontal,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlarmsView } from './components/AlarmsView';
import { CalendarView } from './components/CalendarView';
import { ClockFaces } from './components/ClockFaces';
import { SettingsDrawer } from './components/SettingsDrawer';
import { LapRecord, StopwatchView } from './components/StopwatchView';
import { SynthwaveBackdrop } from './components/SynthwaveBackdrop';
import { TimerView } from './components/TimerView';
import { WeatherTrigger, WeatherView } from './components/WeatherWidget';
import { WorldClockView } from './components/WorldClockView';
import { X55GuideModal } from './components/X55GuideModal';
import { X55Shell } from './components/X55Shell';
import {
  AlarmItem,
  AlarmSoundId,
  AppMode,
  BACKDROP_STYLE_OPTIONS,
  BatteryStatusInfo,
  CLOCK_STYLE_OPTIONS,
  ClockSettings,
  HudVisibilityMode,
  NeonPalette,
  PALETTE_THEMES,
  WeatherData,
  WeatherLocation,
  WorldCity,
  X55Button,
} from './types/clock';
import { synthAudio } from './utils/synthAudio';
import { SmoothThemeProvider, useSmoothPalette } from './utils/smoothTheme';
import { fetchWeatherForLocation, PRESET_WEATHER_CITIES } from './utils/weatherApi';

const STORAGE_SETTINGS_KEY = 'neon85_x55_settings_v3';
const STORAGE_ALARMS_KEY = 'neon85_x55_alarms_v1';
const STORAGE_CITIES_KEY = 'neon85_x55_world_cities_v1';
const STORAGE_WEATHER_LOC_KEY = 'neon85_x55_weather_loc_v1';

const DEFAULT_SETTINGS: ClockSettings = {
  clockStyle: 'digital',
  backdropStyle: 'grid',
  autoBackdrop: false,
  is24Hour: true,
  showSeconds: true,
  ecoMode: false,
  palette: 'outrun',
  autoPalette: false,
  scanlines: false,
  x55Frame: true, // Default directly into Powkiddy X55 1280x720 display!
  hudMode: 'auto',
  ambientHudHidden: false,
  buttonSound: true,
  xboxLayout: false,
};

const DEFAULT_ALARMS: AlarmItem[] = [
  {
    id: 'alarm-morning',
    time: '06:30',
    label: 'Chào buổi sáng',
    enabled: false,
    days: [1, 2, 3, 4, 5],
    sound: 'outrun',
  },
  {
    id: 'alarm-focus',
    time: '21:00',
    label: 'Giờ chơi retro',
    enabled: false,
    days: [0, 6],
    sound: 'crystal',
  },
];

const DEFAULT_WORLD_CITIES: WorldCity[] = [
  { id: 'Asia/Tokyo', name: 'Tokyo', country: 'Nhật Bản', timezone: 'Asia/Tokyo' },
  { id: 'Europe/London', name: 'London', country: 'Anh', timezone: 'Europe/London' },
  { id: 'America/New_York', name: 'New York', country: 'Hoa Kỳ', timezone: 'America/New_York' },
];

const MODES: Array<{ id: AppMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'clock', label: 'Đồng hồ', icon: Clock },
  { id: 'calendar', label: 'Lịch', icon: Calendar },
  { id: 'stopwatch', label: 'Bấm giờ', icon: Timer },
  { id: 'timer', label: 'Đếm lùi', icon: Hourglass },
  { id: 'alarms', label: 'Báo thức', icon: AlarmClock },
  { id: 'world', label: 'Quốc tế', icon: Globe },
];

const PALETTE_KEYS = Object.keys(PALETTE_THEMES) as NeonPalette[];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
    const hostStore = window.x55Host?.loadStore();
    if (hostStore && typeof hostStore[key] === 'string') {
      localStorage.setItem(key, hostStore[key]);
      return JSON.parse(hostStore[key]) as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    window.x55Host?.saveStoreKey(key, serialized);
  } catch {
    // ignore
  }
}

const modeSlideVariants = {
  enter: (dir: number) => ({
    x: dir >= 0 ? 56 : -56,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir: number) => ({
    x: dir >= 0 ? -56 : 56,
    opacity: 0,
  }),
};

const AUTO_BACKDROPS = BACKDROP_STYLE_OPTIONS.filter((b) => b.id !== 'void').map((b) => b.id);
const IS_HANDHELD_X55 =
  typeof window !== 'undefined' && Boolean(window.x55Host?.isHandheld);

interface LiveClockStageProps {
  mode: AppMode;
  clockStyle: ClockSettings['clockStyle'];
  is24Hour: boolean;
  showSeconds: boolean;
  ecoMode: boolean;
  palette: NeonPalette;
  buttonSound: boolean;
  alarms: AlarmItem[];
  worldCities: WorldCity[];
  modalPortal: HTMLDivElement | null;
  onBackToClock: () => void;
  onRegisterX55: (fn: ((btn: X55Button) => boolean) | null) => void;
  onAddAlarm: (newAlarm: Omit<AlarmItem, 'id'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onAddCity: (city: WorldCity) => void;
  onRemoveCity: (id: string) => void;
}

const LiveClockStage: React.FC<LiveClockStageProps> = React.memo(
  ({
    mode,
    clockStyle,
    is24Hour,
    showSeconds,
    ecoMode,
    palette,
    buttonSound,
    alarms,
    worldCities,
    modalPortal,
    onBackToClock,
    onRegisterX55,
    onAddAlarm,
    onToggleAlarm,
    onDeleteAlarm,
    onAddCity,
    onRemoveCity,
  }) => {
    const [now, setNow] = useState<Date>(() => new Date());

    useEffect(() => {
      if (mode !== 'clock' && mode !== 'calendar' && mode !== 'alarms' && mode !== 'world') {
        return;
      }

      const smoothSweep =
        mode === 'clock' &&
        (clockStyle === 'analog' ||
          clockStyle === 'radar' ||
          clockStyle === 'glassDual' ||
          clockStyle === 'glassCrystal') &&
        !ecoMode &&
        showSeconds;

      if (smoothSweep) {
        let rafId = 0;
        let lastEmit = 0;
        const minInterval = IS_HANDHELD_X55 ? 32 : 0;
        const update = (ts: number) => {
          if (minInterval === 0 || ts - lastEmit >= minInterval) {
            lastEmit = ts;
            setNow(new Date());
          }
          rafId = requestAnimationFrame(update);
        };
        rafId = requestAnimationFrame(update);
        return () => cancelAnimationFrame(rafId);
      }

      setNow(new Date());
      const intervalMs = ecoMode || !showSeconds ? 1000 : IS_HANDHELD_X55 ? 500 : 250;
      const interval = window.setInterval(() => {
        setNow(new Date());
      }, intervalMs);
      return () => window.clearInterval(interval);
    }, [mode, clockStyle, ecoMode, showSeconds]);

    return (
      <>
        {mode === 'clock' && (
          <AnimatePresence mode="wait">
            <motion.div
              key={`clock-${clockStyle}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full flex flex-col items-center justify-center"
            >
              <ClockFaces
                now={now}
                styleMode={clockStyle}
                is24Hour={is24Hour}
                showSeconds={showSeconds}
                ecoMode={ecoMode}
                palette={palette}
              />
            </motion.div>
          </AnimatePresence>
        )}

        {mode === 'calendar' && (
          <CalendarView
            now={now}
            is24Hour={is24Hour}
            showSeconds={showSeconds}
            palette={palette}
            buttonSound={buttonSound}
            onBackToClock={onBackToClock}
            onRegisterX55={onRegisterX55}
          />
        )}

        {mode === 'alarms' && (
          <AlarmsView
            now={now}
            alarms={alarms}
            is24Hour={is24Hour}
            palette={palette}
            buttonSound={buttonSound}
            modalPortal={modalPortal}
            onAddAlarm={onAddAlarm}
            onToggleAlarm={onToggleAlarm}
            onDeleteAlarm={onDeleteAlarm}
            onBackToClock={onBackToClock}
            onRegisterX55={onRegisterX55}
          />
        )}

        {mode === 'world' && (
          <WorldClockView
            now={now}
            cities={worldCities}
            is24Hour={is24Hour}
            palette={palette}
            buttonSound={buttonSound}
            modalPortal={modalPortal}
            onAddCity={onAddCity}
            onRemoveCity={onRemoveCity}
            onBackToClock={onBackToClock}
            onRegisterX55={onRegisterX55}
          />
        )}
      </>
    );
  }
);

export default function App() {
  const [settings, setSettings] = useState<ClockSettings>(() => {
    const loaded = loadJson<Partial<ClockSettings>>(STORAGE_SETTINGS_KEY, {});
    const isHandheld = Boolean(window.x55Host?.isHandheld);
    const merged: ClockSettings = {
      ...DEFAULT_SETTINGS,
      x55Frame: isHandheld ? false : DEFAULT_SETTINGS.x55Frame,
      ...loaded,
    };
    if (isHandheld && loaded.x55Frame === undefined) {
      merged.x55Frame = false;
    }
    if (!loaded.hudMode) {
      merged.hudMode = loaded.ambientHudHidden ? 'hidden' : 'auto';
    }
    merged.ambientHudHidden = merged.hudMode === 'hidden';
    const validBackdrop = BACKDROP_STYLE_OPTIONS.some((b) => b.id === merged.backdropStyle);
    if (!validBackdrop) {
      const legacy = loaded.backdropStyle as string | undefined;
      merged.backdropStyle = legacy === 'vapor' || legacy === 'terrain' ? 'highway' : DEFAULT_SETTINGS.backdropStyle;
    }
    return merged;
  });
  const [paletteTransitionMs, setPaletteTransitionMs] = useState<number>(1000);
  const [backdropTransitionMs, setBackdropTransitionMs] = useState<number>(950);
  const currentPaletteMeta = useSmoothPalette(settings.palette, paletteTransitionMs);
  const [mode, setMode] = useState<AppMode>('clock');
  const [slideDir, setSlideDir] = useState<number>(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [exitFocusBtn, setExitFocusBtn] = useState<'cancel' | 'confirm'>('confirm');
  const [appExited, setAppExited] = useState(false);
  const [hudModeToast, setHudModeToast] = useState<string | null>(null);
  const hudToastTimerRef = useRef<number | null>(null);
  const [modalPortal, setModalPortal] = useState<HTMLDivElement | null>(null);
  const [autoControlsVisible, setAutoControlsVisible] = useState<boolean>(true);
  const autoHideTimerRef = useRef<number | null>(null);
  const lastNonHiddenHudModeRef = useRef<'always' | 'auto'>(
    settings.hudMode === 'always' ? 'always' : 'auto'
  );
  if (settings.hudMode && settings.hudMode !== 'hidden') {
    lastNonHiddenHudModeRef.current = settings.hudMode;
  }

  const guideX55Ref = useRef<((btn: X55Button) => boolean) | null>(null);
  const settingsX55Ref = useRef<((btn: X55Button) => boolean) | null>(null);
  const weatherX55Ref = useRef<((btn: X55Button) => boolean) | null>(null);
  const viewX55Ref = useRef<((btn: X55Button) => boolean) | null>(null);

  const registerGuideX55 = useCallback((fn: ((btn: X55Button) => boolean) | null) => {
    guideX55Ref.current = fn;
  }, []);
  const registerSettingsX55 = useCallback((fn: ((btn: X55Button) => boolean) | null) => {
    settingsX55Ref.current = fn;
  }, []);
  const registerWeatherX55 = useCallback((fn: ((btn: X55Button) => boolean) | null) => {
    weatherX55Ref.current = fn;
  }, []);
  const registerViewX55 = useCallback((fn: ((btn: X55Button) => boolean) | null) => {
    viewX55Ref.current = fn;
  }, []);

  const [alarms, setAlarms] = useState<AlarmItem[]>(() =>
    loadJson<AlarmItem[]>(STORAGE_ALARMS_KEY, DEFAULT_ALARMS)
  );
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const lastTriggeredMinuteRef = useRef<string>('');

  // Persistent Stopwatch state (continues running & keeps laps when switching back to Clock)
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchLaps, setStopwatchLaps] = useState<LapRecord[]>([]);
  const stopwatchAccumRef = useRef<number>(0);
  const stopwatchStartedAtRef = useRef<number | null>(null);

  // Persistent Countdown Timer state (continues running in background when switching back to Clock)
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(300);
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerSoundId, setTimerSoundId] = useState<AlarmSoundId>('outrun');

  const [worldCities, setWorldCities] = useState<WorldCity[]>(() =>
    loadJson<WorldCity[]>(STORAGE_CITIES_KEY, DEFAULT_WORLD_CITIES)
  );

  const [weatherLoc, setWeatherLoc] = useState<WeatherLocation>(() =>
    loadJson<WeatherLocation>(STORAGE_WEATHER_LOC_KEY, PRESET_WEATHER_CITIES[0])
  );
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [battery, setBattery] = useState<BatteryStatusInfo>({
    level: 86,
    charging: false,
    supported: false,
  });

  // Persist user preferences
  useEffect(() => {
    saveJson(STORAGE_SETTINGS_KEY, settings);
  }, [settings]);

  useEffect(() => {
    saveJson(STORAGE_ALARMS_KEY, alarms);
  }, [alarms]);

  useEffect(() => {
    saveJson(STORAGE_CITIES_KEY, worldCities);
  }, [worldCities]);

  useEffect(() => {
    saveJson(STORAGE_WEATHER_LOC_KEY, weatherLoc);
  }, [weatherLoc]);

  // Auto-cycle Backdrop every 30s with smooth ~1s crossfade
  useEffect(() => {
    if (!settings.autoBackdrop) return;
    const timer = window.setInterval(() => {
      setBackdropTransitionMs(950);
      setSettings((prev) => {
        const currIdx = AUTO_BACKDROPS.indexOf(prev.backdropStyle);
        const nextBackdrop = AUTO_BACKDROPS[(currIdx + 1) % AUTO_BACKDROPS.length];
        return { ...prev, backdropStyle: nextBackdrop };
      });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [settings.autoBackdrop]);

  // Auto-cycle Color Palette every 10s with smooth ~1s transition
  useEffect(() => {
    if (!settings.autoPalette) return;
    const timer = window.setInterval(() => {
      setPaletteTransitionMs(1000);
      setSettings((prev) => {
        const currIdx = PALETTE_KEYS.indexOf(prev.palette);
        const nextPalette = PALETTE_KEYS[(currIdx + 1) % PALETTE_KEYS.length];
        return { ...prev, palette: nextPalette };
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [settings.autoPalette]);

  // Sync per-backdrop ambient music with buttonSound toggle and current backdrop
  useEffect(() => {
    synthAudio.syncAmbientMusic(settings.buttonSound, settings.backdropStyle);
  }, [settings.buttonSound, settings.backdropStyle]);

  // Unlock Web Audio context smoothly on first user interaction
  useEffect(() => {
    const unlockOnce = () => {
      synthAudio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Sync scrollbar & theme CSS custom properties globally with the smooth color palette
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--scroll-thumb-start', `${currentPaletteMeta.primaryHex}88`);
    root.setProperty('--scroll-thumb-end', `${currentPaletteMeta.accentHex}88`);
    root.setProperty('--scroll-thumb-hover-start', `${currentPaletteMeta.primaryHex}cc`);
    root.setProperty('--scroll-thumb-hover-end', `${currentPaletteMeta.accentHex}cc`);
    root.setProperty('--scroll-track', `${currentPaletteMeta.skyMid}77`);
    root.setProperty('--theme-primary', currentPaletteMeta.primaryHex);
    root.setProperty('--theme-primary-1f', `${currentPaletteMeta.primaryHex}1f`);
    root.setProperty('--theme-primary-33', `${currentPaletteMeta.primaryHex}33`);
    root.setProperty('--theme-primary-66', `${currentPaletteMeta.primaryHex}66`);
    root.setProperty('--theme-primary-cc', `${currentPaletteMeta.primaryHex}cc`);
    root.setProperty('--theme-secondary', currentPaletteMeta.secondaryHex);
    root.setProperty('--theme-secondary-88', `${currentPaletteMeta.secondaryHex}88`);
    root.setProperty('--theme-accent', currentPaletteMeta.accentHex);
    root.setProperty('--theme-accent-24', `${currentPaletteMeta.accentHex}24`);
    root.setProperty('--theme-accent-55', `${currentPaletteMeta.accentHex}55`);
    root.setProperty('--theme-accent-66', `${currentPaletteMeta.accentHex}66`);
    root.setProperty('--theme-accent-88', `${currentPaletteMeta.accentHex}88`);
    root.setProperty('--theme-grid', currentPaletteMeta.gridColor);
  }, [currentPaletteMeta]);

  // Clock ticks are isolated inside LiveClockStage so App and Backdrop do not re-render every frame/second.

  // Real Battery Status API + ROCKNIX Linux sysfs fallback via x55Host
  useEffect(() => {
    let disposed = false;
    let hostTimer: number | null = null;

    const pollHostBattery = async () => {
      if (!window.x55Host?.getBattery) return false;
      try {
        const info = await window.x55Host.getBattery();
        if (!disposed && info && info.supported) {
          setBattery(info);
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    };

    pollHostBattery().then((hasHostBattery) => {
      if (hasHostBattery && !disposed) {
        hostTimer = window.setInterval(() => {
          void pollHostBattery();
        }, 15000);
      }
    });

    let batteryManager: {
      level: number;
      charging: boolean;
      addEventListener: (name: string, fn: () => void) => void;
      removeEventListener: (name: string, fn: () => void) => void;
    } | null = null;

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (name: string, fn: () => void) => void;
        removeEventListener: (name: string, fn: () => void) => void;
      }>;
    };

    const syncBattery = () => {
      if (!batteryManager) return;
      setBattery({
        level: Math.round(batteryManager.level * 100),
        charging: batteryManager.charging,
        supported: true,
      });
    };

    if (typeof nav.getBattery === 'function' && !window.x55Host?.isHandheld) {
      nav
        .getBattery()
        .then((bm) => {
          batteryManager = bm;
          syncBattery();
          bm.addEventListener('levelchange', syncBattery);
          bm.addEventListener('chargingchange', syncBattery);
        })
        .catch(() => {});
    }

    return () => {
      disposed = true;
      if (hostTimer !== null) window.clearInterval(hostTimer);
      if (batteryManager) {
        batteryManager.removeEventListener('levelchange', syncBattery);
        batteryManager.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Alarm Trigger Checker (polls clock once per second without triggering React re-renders)
  useEffect(() => {
    const checkAlarms = () => {
      const current = new Date();
      const hh = String(current.getHours()).padStart(2, '0');
      const mm = String(current.getMinutes()).padStart(2, '0');
      const currentKey = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}-${hh}:${mm}`;
      const currentTime = `${hh}:${mm}`;
      const dayIdx = current.getDay();

      if (lastTriggeredMinuteRef.current === currentKey) return;

      const matched = alarms.find(
        (a) =>
          a.enabled &&
          a.time === currentTime &&
          (a.days.length === 0 || a.days.includes(dayIdx))
      );

      if (matched) {
        lastTriggeredMinuteRef.current = currentKey;
        setRingingAlarm(matched);
        synthAudio.startLoopingAlarm(matched.sound);
        if (matched.days.length === 0) {
          setAlarms((prev) =>
            prev.map((item) => (item.id === matched.id ? { ...item, enabled: false } : item))
          );
        }
      }
    };

    checkAlarms();
    const timer = window.setInterval(checkAlarms, 1000);
    return () => window.clearInterval(timer);
  }, [alarms]);

  // Live Open-Meteo Weather Fetcher
  const loadWeather = useCallback(async (loc: WeatherLocation) => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const data = await fetchWeatherForLocation(loc);
      setWeatherData(data);
    } catch {
      setWeatherError('Không thể cập nhật thời tiết');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(weatherLoc);
    const timer = window.setInterval(() => loadWeather(weatherLoc), 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [weatherLoc, loadWeather]);

  const handleUseGeolocation = () => {
    if (!navigator.geolocation) {
      setWeatherError('Thiết bị không hỗ trợ định vị GPS');
      return;
    }
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWeatherLoc({
          name: 'Vị trí hiện tại',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      () => {
        setWeatherLoading(false);
        setWeatherError('Chưa được cấp quyền vị trí');
      },
      { timeout: 8000 }
    );
  };

  const pokeAutoControls = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    const effective = settings.hudMode ?? (settings.ambientHudHidden ? 'hidden' : 'auto');
    if (effective !== 'auto') {
      setAutoControlsVisible(true);
      return;
    }
    setAutoControlsVisible(true);
    autoHideTimerRef.current = window.setTimeout(() => {
      setAutoControlsVisible(false);
      autoHideTimerRef.current = null;
    }, 3500);
  }, [settings.hudMode, settings.ambientHudHidden]);

  useEffect(() => {
    pokeAutoControls();
    return () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
  }, [pokeAutoControls, settings.hudMode, settingsOpen, mode]);

  const showHudToast = useCallback((label: string) => {
    if (hudToastTimerRef.current !== null) {
      window.clearTimeout(hudToastTimerRef.current);
      hudToastTimerRef.current = null;
    }
    setHudModeToast(label);
    hudToastTimerRef.current = window.setTimeout(() => {
      setHudModeToast(null);
      hudToastTimerRef.current = null;
    }, 1600);
  }, []);

  useEffect(() => {
    return () => {
      if (hudToastTimerRef.current !== null) {
        window.clearTimeout(hudToastTimerRef.current);
      }
    };
  }, []);

  const toggleHiddenHud = useCallback(() => {
    setSettings((prev) => {
      const curMode = prev.hudMode ?? (prev.ambientHudHidden ? 'hidden' : 'auto');
      if (curMode === 'hidden') {
        const restore = lastNonHiddenHudModeRef.current;
        return { ...prev, hudMode: restore, ambientHudHidden: false };
      }
      lastNonHiddenHudModeRef.current = curMode;
      return { ...prev, hudMode: 'hidden', ambientHudHidden: true };
    });
  }, []);

  const cycleHudMode = useCallback(() => {
    const order: HudVisibilityMode[] = ['always', 'auto', 'hidden'];
    const labels: Record<HudVisibilityMode, string> = {
      always: 'Thanh điều khiển: Luôn hiện',
      auto: 'Thanh điều khiển: Tự động ẩn',
      hidden: 'Thanh điều khiển: Luôn ẩn · Nhấn B để hiện',
    };
    setSettings((prev) => {
      const curMode = prev.hudMode ?? (prev.ambientHudHidden ? 'hidden' : 'auto');
      const nextMode = order[(order.indexOf(curMode) + 1) % order.length];
      if (nextMode !== 'hidden') {
        lastNonHiddenHudModeRef.current = nextMode;
      }
      showHudToast(labels[nextMode]);
      return {
        ...prev,
        hudMode: nextMode,
        ambientHudHidden: nextMode === 'hidden',
      };
    });
  }, [showHudToast]);

  // Background Countdown Timer Loop
  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setTimerRunning(false);
          setTimerFinished(true);
          synthAudio.startLoopingAlarm(timerSoundId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, timerSoundId]);

  const getStopwatchElapsedMs = useCallback(() => {
    if (stopwatchRunning && stopwatchStartedAtRef.current !== null) {
      return stopwatchAccumRef.current + (performance.now() - stopwatchStartedAtRef.current);
    }
    return stopwatchAccumRef.current;
  }, [stopwatchRunning]);

  const handleStopwatchToggle = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    if (stopwatchRunning) {
      if (stopwatchStartedAtRef.current !== null) {
        stopwatchAccumRef.current += performance.now() - stopwatchStartedAtRef.current;
      }
      stopwatchStartedAtRef.current = null;
      setStopwatchRunning(false);
    } else {
      stopwatchStartedAtRef.current = performance.now();
      setStopwatchRunning(true);
    }
  }, [settings.buttonSound, stopwatchRunning]);

  const handleStopwatchLap = useCallback(() => {
    const currentElapsed = getStopwatchElapsedMs();
    if (!stopwatchRunning && currentElapsed === 0) return;
    if (settings.buttonSound) synthAudio.playUiTick();
    setStopwatchLaps((prev) => {
      const prevTotal = prev.length > 0 ? prev[0].totalMs : 0;
      const splitMs = Math.max(0, currentElapsed - prevTotal);
      return [{ id: prev.length + 1, splitMs, totalMs: currentElapsed }, ...prev];
    });
  }, [getStopwatchElapsedMs, stopwatchRunning, settings.buttonSound]);

  const handleStopwatchReset = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    setStopwatchRunning(false);
    stopwatchAccumRef.current = 0;
    stopwatchStartedAtRef.current = null;
    setStopwatchLaps([]);
  }, [settings.buttonSound]);

  const stopTimerRinging = useCallback(() => {
    synthAudio.stopAlarm();
    setTimerFinished(false);
  }, []);

  const handleTimerApplyPreset = useCallback(
    (secs: number) => {
      if (settings.buttonSound) synthAudio.playUiTick();
      stopTimerRinging();
      setTimerRunning(false);
      setTimerTotalSeconds(secs);
      setTimerRemainingSeconds(secs);
    },
    [settings.buttonSound, stopTimerRinging]
  );

  const handleTimerAdjust = useCallback(
    (deltaSeconds: number) => {
      if (timerRunning) return;
      if (settings.buttonSound) synthAudio.playUiTick();
      stopTimerRinging();
      setTimerTotalSeconds((prev) => {
        const next = Math.max(10, Math.min(35999, prev + deltaSeconds));
        setTimerRemainingSeconds(next);
        return next;
      });
    },
    [timerRunning, settings.buttonSound, stopTimerRinging]
  );

  const handleTimerToggle = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    if (timerFinished) {
      stopTimerRinging();
      setTimerRemainingSeconds(timerTotalSeconds);
      return;
    }
    if (timerRemainingSeconds === 0) {
      setTimerRemainingSeconds(timerTotalSeconds);
    }
    setTimerRunning((r) => !r);
  }, [settings.buttonSound, timerFinished, timerRemainingSeconds, timerTotalSeconds, stopTimerRinging]);

  const handleTimerReset = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    stopTimerRinging();
    setTimerRunning(false);
    setTimerRemainingSeconds(timerTotalSeconds);
  }, [settings.buttonSound, timerTotalSeconds, stopTimerRinging]);

  const handleConfirmExit = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    synthAudio.stopAlarm();
    synthAudio.syncAmbientMusic(false, settings.backdropStyle);
    setTimerRunning(false);
    setTimerFinished(false);
    setExitConfirmOpen(false);
    setAppExited(true);
    if (window.x55Host?.quit) {
      window.x55Host.quit();
      return;
    }
    try {
      window.close();
    } catch {
      // ignore when browser blocks window.close()
    }
  }, [settings.buttonSound, settings.backdropStyle]);

  const handleReopenFromExit = useCallback(() => {
    if (settings.buttonSound) {
      synthAudio.unlock();
      synthAudio.playUiTick();
    }
    setAppExited(false);
    synthAudio.syncAmbientMusic(settings.buttonSound, settings.backdropStyle);
  }, [settings.buttonSound, settings.backdropStyle]);

  const updateSettings = useCallback(
    (patch: Partial<ClockSettings>) => {
      pokeAutoControls();
      if (patch.palette !== undefined) setPaletteTransitionMs(240);
      if (patch.backdropStyle !== undefined) setBackdropTransitionMs(260);
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.hudMode !== undefined) {
          next.ambientHudHidden = patch.hudMode === 'hidden';
        } else if (patch.ambientHudHidden !== undefined) {
          next.hudMode = patch.ambientHudHidden ? 'hidden' : lastNonHiddenHudModeRef.current;
        }
        return next;
      });
    },
    [pokeAutoControls]
  );

  const switchMode = useCallback(
    (nextMode: AppMode) => {
      if (nextMode === mode && !weatherOpen) return;
      if (settings.buttonSound) synthAudio.playUiTick();
      if (weatherOpen && nextMode === mode) {
        setSlideDir(-1);
        setWeatherOpen(false);
        return;
      }
      const currIdx = MODES.findIndex((m) => m.id === mode);
      const nextIdx = MODES.findIndex((m) => m.id === nextMode);
      setSlideDir(nextIdx >= currIdx ? 1 : -1);
      setWeatherOpen(false);
      setMode(nextMode);
    },
    [mode, weatherOpen, settings.buttonSound]
  );

  const cycleMode = useCallback(
    (delta: number) => {
      if (settings.buttonSound) synthAudio.playUiTick();
      setWeatherOpen(false);
      setSlideDir(delta >= 0 ? 1 : -1);
      setMode((prev) => {
        const idx = MODES.findIndex((m) => m.id === prev);
        const nextIdx = (idx + delta + MODES.length) % MODES.length;
        return MODES[nextIdx].id;
      });
    },
    [settings.buttonSound]
  );

  const cycleClockStyleDelta = useCallback(
    (delta: number) => {
      if (settings.buttonSound) synthAudio.playUiTick();
      pokeAutoControls();
      setSettings((prev) => {
        const idx = CLOCK_STYLE_OPTIONS.findIndex((s) => s.id === prev.clockStyle);
        const next =
          CLOCK_STYLE_OPTIONS[(idx + delta + CLOCK_STYLE_OPTIONS.length) % CLOCK_STYLE_OPTIONS.length];
        return { ...prev, clockStyle: next.id };
      });
    },
    [settings.buttonSound, pokeAutoControls]
  );

  const cycleBackdrop = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    pokeAutoControls();
    setBackdropTransitionMs(260);
    setSettings((prev) => {
      const idx = BACKDROP_STYLE_OPTIONS.findIndex((b) => b.id === prev.backdropStyle);
      const next = BACKDROP_STYLE_OPTIONS[(idx + 1) % BACKDROP_STYLE_OPTIONS.length];
      return { ...prev, autoBackdrop: false, backdropStyle: next.id };
    });
  }, [settings.buttonSound, pokeAutoControls]);

  const cyclePalette = useCallback(() => {
    if (settings.buttonSound) synthAudio.playUiTick();
    pokeAutoControls();
    setPaletteTransitionMs(240);
    setSettings((prev) => {
      const idx = PALETTE_KEYS.indexOf(prev.palette);
      const next = PALETTE_KEYS[(idx + 1) % PALETTE_KEYS.length];
      return { ...prev, autoPalette: false, palette: next };
    });
  }, [settings.buttonSound, pokeAutoControls]);

  const handleBackToClock = useCallback(() => {
    switchMode('clock');
  }, [switchMode]);

  const handleAddAlarm = useCallback((newAlarm: Omit<AlarmItem, 'id'>) => {
    setAlarms((prev) => [...prev, { ...newAlarm, id: `alarm-${Date.now()}` }]);
  }, []);

  const handleToggleAlarm = useCallback((id: string) => {
    setAlarms((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  }, []);

  const handleDeleteAlarm = useCallback((id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleAddCity = useCallback((city: WorldCity) => {
    setWorldCities((prev) => [...prev, city]);
  }, []);

  const handleRemoveCity = useCallback((id: string) => {
    setWorldCities((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const dismissAlarm = useCallback(() => {
    synthAudio.stopAlarm();
    setRingingAlarm(null);
  }, []);

  const snoozeAlarm = useCallback(() => {
    if (!ringingAlarm) return;
    synthAudio.stopAlarm();
    const snoozeTarget = new Date(Date.now() + 5 * 60 * 1000);
    const hh = String(snoozeTarget.getHours()).padStart(2, '0');
    const mm = String(snoozeTarget.getMinutes()).padStart(2, '0');
    setAlarms((prev) => [
      ...prev,
      {
        id: `snooze-${Date.now()}`,
        time: `${hh}:${mm}`,
        label: `${ringingAlarm.label} (Báo lại)`,
        enabled: true,
        days: [],
        sound: ringingAlarm.sound,
      },
    ]);
    setRingingAlarm(null);
  }, [ringingAlarm]);

  // Unified Priority-Layered Powkiddy X55 Hardware Button Dispatcher
  const handleX55Action = useCallback(
    (btn: X55Button) => {
      synthAudio.unlock();
      pokeAutoControls();

      if (appExited) {
        handleReopenFromExit();
        return;
      }

      // Layer 1: Active Ringing Alarm or Background Timer Overlay
      if (ringingAlarm) {
        if (btn === 'A' || btn === 'START') dismissAlarm();
        else if (btn === 'B' || btn === 'Y') snoozeAlarm();
        return;
      }

      if (timerFinished && (weatherOpen || mode !== 'timer')) {
        if (btn === 'A' || btn === 'B' || btn === 'START') {
          if (settings.buttonSound) synthAudio.playUiTick();
          stopTimerRinging();
          setTimerRemainingSeconds(timerTotalSeconds);
        }
        return;
      }

      // Layer 1.5: Exit Confirmation Modal
      if (exitConfirmOpen) {
        if (btn === 'LEFT' || btn === 'RIGHT') {
          if (settings.buttonSound) synthAudio.playUiTick();
          setExitFocusBtn((prev) => (prev === 'confirm' ? 'cancel' : 'confirm'));
        } else if (btn === 'A') {
          if (exitFocusBtn === 'confirm') {
            handleConfirmExit();
          } else {
            if (settings.buttonSound) synthAudio.playUiTick();
            setExitConfirmOpen(false);
          }
        } else if (btn === 'B' || btn === 'SELECT' || btn === 'START') {
          if (settings.buttonSound) synthAudio.playUiTick();
          setExitConfirmOpen(false);
        }
        return;
      }

      // Layer 2: X55 Guide Modal
      if (guideOpen) {
        guideX55Ref.current?.(btn);
        return;
      }

      // Layer 3: Main Settings Drawer
      if (settingsOpen) {
        const handled = settingsX55Ref.current?.(btn);
        if (handled) return;
        if (btn === 'L2') cycleBackdrop();
        else if (btn === 'R2') cyclePalette();
        return;
      }

      // Layer 4: Transparent Slide-In Weather View
      if (weatherOpen) {
        const handled = weatherX55Ref.current?.(btn);
        if (handled) return;
      }

      // Layer 5: Active Utility Mode View (Calendar, Stopwatch, Timer, Alarms, WorldClock)
      if (!weatherOpen && mode !== 'clock') {
        const handled = viewX55Ref.current?.(btn);
        if (handled) return;
      }

      // Layer 6: Global Controls & Clock Screen Controls
      if (btn === 'L1') {
        cycleMode(-1);
        return;
      }
      if (btn === 'R1') {
        cycleMode(1);
        return;
      }
      if (btn === 'L2') {
        cycleBackdrop();
        return;
      }
      if (btn === 'R2') {
        cyclePalette();
        return;
      }
      if (btn === 'START') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setSettingsOpen(true);
        return;
      }
      if (btn === 'SELECT') {
        if (settings.buttonSound) synthAudio.playUiTick();
        setExitFocusBtn('confirm');
        setExitConfirmOpen(true);
        return;
      }

      if (!weatherOpen && mode === 'clock') {
        if (btn === 'LEFT') cycleClockStyleDelta(-1);
        else if (btn === 'RIGHT') cycleClockStyleDelta(1);
        else if (btn === 'X') {
          if (settings.buttonSound) synthAudio.playUiTick();
          pokeAutoControls();
          updateSettings({ is24Hour: !settings.is24Hour });
        } else if (btn === 'UP') {
          if (settings.buttonSound) synthAudio.playUiTick();
          setSlideDir(1);
          setWeatherOpen(true);
        } else if (btn === 'DOWN') {
          if (settings.buttonSound) synthAudio.playUiTick();
          setGuideOpen(true);
        } else if (btn === 'A') {
          const nextSound = !settings.buttonSound;
          if (nextSound) {
            synthAudio.unlock();
            synthAudio.playUiTick();
          }
          pokeAutoControls();
          updateSettings({ buttonSound: nextSound });
        } else if (btn === 'B') {
          if (settings.buttonSound) synthAudio.playUiTick();
          cycleHudMode();
        } else if (btn === 'Y') {
          if (settings.buttonSound) synthAudio.playUiTick();
          pokeAutoControls();
          updateSettings({ ecoMode: !settings.ecoMode });
        }
      }
    },
    [
      appExited,
      ringingAlarm,
      exitConfirmOpen,
      exitFocusBtn,
      guideOpen,
      settingsOpen,
      weatherOpen,
      mode,
      settings.buttonSound,
      settings.is24Hour,
      settings.ecoMode,
      handleReopenFromExit,
      handleConfirmExit,
      dismissAlarm,
      snoozeAlarm,
      timerFinished,
      timerTotalSeconds,
      stopTimerRinging,
      cycleBackdrop,
      cyclePalette,
      cycleMode,
      cycleClockStyleDelta,
      cycleHudMode,
      pokeAutoControls,
      toggleHiddenHud,
      updateSettings,
    ]
  );

  const latestHandleX55Ref = useRef(handleX55Action);
  latestHandleX55Ref.current = handleX55Action;

  const latestXboxLayoutRef = useRef(Boolean(settings.xboxLayout));
  latestXboxLayoutRef.current = Boolean(settings.xboxLayout);

  // Full Keyboard Mapping to Powkiddy X55 Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable);

      if (inEditable) {
        if (e.key === 'Escape') {
          e.preventDefault();
          target?.blur();
          latestHandleX55Ref.current('B');
        }
        return;
      }

      const k = e.key.toLowerCase();
      let mapped: X55Button | null = null;

      if (e.key === 'ArrowUp' || k === 'w') mapped = 'UP';
      else if (e.key === 'ArrowDown' || k === 's') mapped = 'DOWN';
      else if (e.key === 'ArrowLeft' || k === 'a') mapped = 'LEFT';
      else if (e.key === 'ArrowRight' || k === 'd') mapped = 'RIGHT';
      else if (e.key === 'Enter' || e.key === ' ') mapped = 'A';
      else if (e.key === 'Escape' || e.key === 'Backspace') mapped = 'B';
      else if (k === 'x') mapped = 'X';
      else if (k === 'y') mapped = 'Y';
      else if (k === 'q' || e.key === '[') mapped = 'L1';
      else if (k === 'e' || e.key === ']') mapped = 'R1';
      else if (e.key === '1' || k === 'g') mapped = 'L2';
      else if (e.key === '2' || k === 'c') mapped = 'R2';
      else if (e.key === 'Tab') mapped = 'SELECT';
      else if (k === 'm' || e.key === 'F1') mapped = 'START';
      else if (k === 'h') {
        toggleHiddenHud();
        return;
      }

      if (mapped) {
        e.preventDefault();
        latestHandleX55Ref.current(mapped);
      } else {
        pokeAutoControls();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleHiddenHud, pokeAutoControls]);

  // High-responsiveness Gamepad API Polling (D-Pad + Left Analog Stick + Repeating Hold)
  useEffect(() => {
    const heldSince: Partial<Record<X55Button, number>> = {};
    const lastFired: Partial<Record<X55Button, number>> = {};
    const DIR_BUTTONS: X55Button[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
    const INITIAL_DELAY = 320;
    const REPEAT_INTERVAL = 115;

    const timer = window.setInterval(() => {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      let pad: Gamepad | null = null;
      for (const candidate of pads) {
        if (candidate && candidate.connected) {
          pad = candidate;
          break;
        }
      }
      if (!pad) return;

      const nowMs = performance.now();
      const axisX = pad.axes[0] ?? 0;
      const axisY = pad.axes[1] ?? 0;
      const xbox = latestXboxLayoutRef.current;

      const state: Record<X55Button, boolean> = {
        UP: Boolean(pad.buttons[12]?.pressed) || axisY < -0.55,
        DOWN: Boolean(pad.buttons[13]?.pressed) || axisY > 0.55,
        LEFT: Boolean(pad.buttons[14]?.pressed) || axisX < -0.55,
        RIGHT: Boolean(pad.buttons[15]?.pressed) || axisX > 0.55,
        A: Boolean(pad.buttons[xbox ? 0 : 1]?.pressed),
        B: Boolean(pad.buttons[xbox ? 1 : 0]?.pressed),
        X: Boolean(pad.buttons[xbox ? 2 : 3]?.pressed),
        Y: Boolean(pad.buttons[xbox ? 3 : 2]?.pressed),
        L1: Boolean(pad.buttons[4]?.pressed),
        R1: Boolean(pad.buttons[5]?.pressed),
        L2: Boolean(pad.buttons[6]?.pressed),
        R2: Boolean(pad.buttons[7]?.pressed),
        SELECT: Boolean(pad.buttons[8]?.pressed),
        START: Boolean(pad.buttons[9]?.pressed),
      };

      (Object.keys(state) as X55Button[]).forEach((btn) => {
        const isDown = state[btn];
        if (!isDown) {
          delete heldSince[btn];
          delete lastFired[btn];
          return;
        }

        if (heldSince[btn] === undefined) {
          heldSince[btn] = nowMs;
          lastFired[btn] = nowMs;
          latestHandleX55Ref.current(btn);
          return;
        }

        if (DIR_BUTTONS.includes(btn)) {
          const heldMs = nowMs - heldSince[btn]!;
          const sinceLast = nowMs - (lastFired[btn] ?? 0);
          if (heldMs >= INITIAL_DELAY && sinceLast >= REPEAT_INTERVAL) {
            lastFired[btn] = nowMs;
            latestHandleX55Ref.current(btn);
          }
        }
      });
    }, 32);

    return () => window.clearInterval(timer);
  }, []);

  const activeAlarmCount = alarms.filter((a) => a.enabled).length;

  const BatteryIcon = battery.charging
    ? BatteryCharging
    : battery.level <= 20
    ? BatteryLow
    : battery.level <= 55
    ? BatteryMedium
    : Battery;

  const batteryColorClass = battery.charging
    ? 'text-emerald-300'
    : battery.level <= 20
    ? 'text-rose-400'
    : 'text-cyan-300';

  const currentBackdropMeta = BACKDROP_STYLE_OPTIONS.find((b) => b.id === settings.backdropStyle);
  const effectiveHudMode = settings.hudMode ?? (settings.ambientHudHidden ? 'hidden' : 'auto');
  const hideAllHud = effectiveHudMode === 'hidden';
  const showSecondaryControls = !hideAllHud && (effectiveHudMode === 'always' || autoControlsVisible);

  const appSurface = (
    <div
      style={{ containerType: 'size' }}
      onPointerDown={pokeAutoControls}
      onPointerMove={(e) => {
        if (effectiveHudMode !== 'auto') return;
        const rect = e.currentTarget.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        if (relY < 76 || relY > rect.height - 124) {
          pokeAutoControls();
        }
      }}
      className={`relative w-full overflow-hidden flex flex-col justify-between ${
        settings.x55Frame ? 'h-full' : 'h-screen min-h-screen'
      }`}
    >
      {/* Dynamic 80s Animated Backdrop */}
      <SynthwaveBackdrop
        palette={settings.palette}
        backdropStyle={settings.backdropStyle}
        ecoMode={settings.ecoMode}
        minimalMode={!weatherOpen && mode === 'clock' && settings.clockStyle === 'minimal'}
        colorTransitionMs={paletteTransitionMs}
        backdropTransitionMs={backdropTransitionMs}
      />

      {/* Top HUD Bar */}
      <header
        className={`relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 transition-opacity duration-300 ${
          hideAllHud ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <WeatherTrigger
          weather={weatherData}
          loading={weatherLoading}
          error={weatherError}
          currentLocation={weatherLoc}
          palette={settings.palette}
          buttonSound={settings.buttonSound}
          hidden={weatherOpen}
          onOpen={() => {
            setSlideDir(1);
            setWeatherOpen(true);
          }}
        />

        <div
          className={`flex items-center gap-1.5 sm:gap-2 shrink-0 transition-all duration-300 ${
            showSecondaryControls
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-1.5 pointer-events-none'
          }`}
        >
          {/* Quick Cycle Graphic Backdrop */}
          <button
            type="button"
            onClick={cycleBackdrop}
            title={`Đổi phông nền: ${settings.autoBackdrop ? 'Tự động (30s) · ' : ''}${currentBackdropMeta?.label ?? ''}`}
            className="hidden lg:flex min-h-[38px] px-3 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 items-center gap-1.5 text-xs font-medium text-indigo-100 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <Layers className="w-3.5 h-3.5" style={{ color: currentPaletteMeta.accentHex }} />
            <span>{settings.autoBackdrop ? `Tự động · ${currentBackdropMeta?.label}` : currentBackdropMeta?.label}</span>
          </button>

          {/* Quick Cycle Color Palette */}
          <button
            type="button"
            onClick={cyclePalette}
            title={`Đổi bảng màu: ${settings.autoPalette ? 'Tự động (10s) · ' : ''}${currentPaletteMeta.name}`}
            className="hidden xl:flex min-h-[38px] px-3 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 items-center gap-1.5 text-xs font-medium text-indigo-100 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer whitespace-nowrap transition-colors"
          >
            <Palette className="w-3.5 h-3.5" style={{ color: currentPaletteMeta.primaryHex }} />
            <span>{settings.autoPalette ? `Tự động · ${currentPaletteMeta.name}` : currentPaletteMeta.name}</span>
          </button>

          {/* 12/24H Quick Toggle */}
          <button
            type="button"
            onClick={() => {
              if (settings.buttonSound) synthAudio.playUiTick();
              updateSettings({ is24Hour: !settings.is24Hour });
            }}
            title="Chuyển định dạng 12h / 24h"
            className="min-h-[38px] px-3 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 text-xs font-bold text-indigo-100 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer whitespace-nowrap transition-colors"
          >
            {settings.is24Hour ? '24H' : '12H'}
          </button>

          {/* Eco Battery Saver */}
          <button
            type="button"
            onClick={() => {
              if (settings.buttonSound) synthAudio.playUiTick();
              updateSettings({ ecoMode: !settings.ecoMode });
            }}
            title="Chế độ tiết kiệm pin tối ưu"
            className={`min-h-[38px] px-3 rounded-xl border backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              settings.ecoMode
                ? 'bg-emerald-500/25 border-emerald-400/55 text-emerald-200'
                : 'bg-[#0a1445]/34 hover:bg-[#111f66]/46 border-indigo-300/22 hover:border-indigo-200/40 text-indigo-100'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Eco</span>
          </button>

          {/* Sound & Backdrop Music Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextSound = !settings.buttonSound;
              if (nextSound) {
                synthAudio.unlock();
                synthAudio.playUiTick();
              }
              updateSettings({ buttonSound: nextSound });
            }}
            aria-label={settings.buttonSound ? 'Tắt âm thanh phím và nhạc nền' : 'Bật âm thanh phím và nhạc nền'}
            title={settings.buttonSound ? 'Tắt âm thanh phím & nhạc nền' : 'Bật âm thanh phím & nhạc nền'}
            className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl border backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              settings.buttonSound
                ? 'bg-[#0a1445]/34 hover:bg-[#111f66]/46 border-indigo-300/22 hover:border-indigo-200/40 text-indigo-100'
                : 'bg-[#0a1445]/24 hover:bg-[#111f66]/40 border-indigo-300/18 text-indigo-300/65 hover:text-indigo-100'
            }`}
          >
            {settings.buttonSound ? (
              <Volume2 className="w-4 h-4" style={{ color: currentPaletteMeta.accentHex }} />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span className="hidden md:inline">{settings.buttonSound ? 'Nhạc' : 'Tắt âm'}</span>
          </button>

          {/* Settings Drawer Trigger */}
          <button
            type="button"
            onClick={() => {
              if (settings.buttonSound) synthAudio.playUiTick();
              setSettingsOpen(true);
            }}
            aria-label="Mở cài đặt"
            title="Cài đặt giao diện & đồ họa (START)"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 text-indigo-100 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Focal Stage — Smooth Horizontal Slide Across Main Modes & Weather */}
      <main
        className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden py-1"
        onDoubleClick={() => {
          if (!weatherOpen && mode === 'clock') {
            toggleHiddenHud();
          }
        }}
      >
        <AnimatePresence mode="wait" custom={slideDir}>
          <motion.div
            key={weatherOpen ? 'weather' : mode}
            custom={slideDir}
            variants={modeSlideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full flex flex-col items-center justify-center"
          >
            {weatherOpen ? (
              <WeatherView
                weather={weatherData}
                loading={weatherLoading}
                error={weatherError}
                currentLocation={weatherLoc}
                palette={settings.palette}
                buttonSound={settings.buttonSound}
                modalPortal={modalPortal}
                onClose={() => {
                  setSlideDir(-1);
                  setWeatherOpen(false);
                }}
                onSelectLocation={(loc) => setWeatherLoc(loc)}
                onUseGeolocation={handleUseGeolocation}
                onRefresh={() => loadWeather(weatherLoc)}
                onRegisterX55={registerWeatherX55}
              />
            ) : (
              <>
                {(mode === 'clock' || mode === 'calendar' || mode === 'alarms' || mode === 'world') && (
                  <LiveClockStage
                    mode={mode}
                    clockStyle={settings.clockStyle}
                    is24Hour={settings.is24Hour}
                    showSeconds={settings.showSeconds}
                    ecoMode={settings.ecoMode}
                    palette={settings.palette}
                    buttonSound={settings.buttonSound}
                    alarms={alarms}
                    worldCities={worldCities}
                    modalPortal={modalPortal}
                    onBackToClock={handleBackToClock}
                    onRegisterX55={registerViewX55}
                    onAddAlarm={handleAddAlarm}
                    onToggleAlarm={handleToggleAlarm}
                    onDeleteAlarm={handleDeleteAlarm}
                    onAddCity={handleAddCity}
                    onRemoveCity={handleRemoveCity}
                  />
                )}

                {mode === 'stopwatch' && (
                  <StopwatchView
                    palette={settings.palette}
                    ecoMode={settings.ecoMode}
                    buttonSound={settings.buttonSound}
                    running={stopwatchRunning}
                    laps={stopwatchLaps}
                    getElapsedMs={getStopwatchElapsedMs}
                    onToggle={handleStopwatchToggle}
                    onLap={handleStopwatchLap}
                    onReset={handleStopwatchReset}
                    onBackToClock={handleBackToClock}
                    onRegisterX55={registerViewX55}
                  />
                )}

                {mode === 'timer' && (
                  <TimerView
                    palette={settings.palette}
                    ecoMode={settings.ecoMode}
                    buttonSound={settings.buttonSound}
                    modalPortal={modalPortal}
                    totalSeconds={timerTotalSeconds}
                    remainingSeconds={timerRemainingSeconds}
                    running={timerRunning}
                    finished={timerFinished}
                    soundId={timerSoundId}
                    onApplyPreset={handleTimerApplyPreset}
                    onAdjustTime={handleTimerAdjust}
                    onToggle={handleTimerToggle}
                    onReset={handleTimerReset}
                    onSelectSound={setTimerSoundId}
                    onBackToClock={handleBackToClock}
                    onRegisterX55={registerViewX55}
                  />
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Floating Navigation Dock */}
      <footer
        className={`relative z-20 shrink-0 flex flex-col items-center gap-1.5 pb-3 px-4 transition-all duration-300 ${
          hideAllHud ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100'
        }`}
      >
        {/* Clock Styles Text Bar — Auto-hides smoothly together with top utility strip */}
        {!weatherOpen && mode === 'clock' && (
          <div
            className={`flex items-center gap-1.5 sm:gap-2 px-1 py-0.5 overflow-x-auto max-w-full transition-all duration-300 ${
              showSecondaryControls
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-1.5 pointer-events-none'
            }`}
          >
            {CLOCK_STYLE_OPTIONS.map((styleOption) => {
              const active = settings.clockStyle === styleOption.id;
              return (
                <button
                  key={styleOption.id}
                  type="button"
                  onClick={() => {
                    if (settings.buttonSound) synthAudio.playUiTick();
                    pokeAutoControls();
                    updateSettings({ clockStyle: styleOption.id });
                  }}
                  style={
                    active
                      ? {
                          background: `linear-gradient(135deg, ${currentPaletteMeta.primaryHex}36, ${currentPaletteMeta.secondaryHex}2c)`,
                          border: `1.5px solid ${currentPaletteMeta.primaryHex}b5`,
                          boxShadow: `0 0 14px ${currentPaletteMeta.primaryHex}38`,
                        }
                      : { border: '1.5px solid transparent' }
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white backdrop-blur-[4px]' : 'text-indigo-200/75 hover:text-white'
                  }`}
                >
                  {styleOption.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Mode Dock */}
        <nav
          aria-label="Chế độ tiện ích"
          className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] shadow-[0_10px_32px_rgba(2,5,21,0.45),inset_0_1px_0_rgba(255,255,255,0.09)] overflow-x-auto max-w-full"
        >
          {MODES.map((item) => {
            const Icon = item.icon;
            const active = !weatherOpen && mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchMode(item.id)}
                style={
                  active
                    ? {
                        background: `linear-gradient(135deg, ${currentPaletteMeta.primaryHex}4d, ${currentPaletteMeta.secondaryHex}42)`,
                        border: `1px solid ${currentPaletteMeta.primaryHex}99`,
                        boxShadow: `0 0 16px ${currentPaletteMeta.primaryHex}40`,
                      }
                    : { border: '1px solid transparent' }
                }
                className={`min-h-[38px] px-3 sm:px-4 py-1.5 rounded-xl flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white' : 'text-indigo-200/80 hover:text-white hover:bg-[#111f66]/45'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'alarms' && activeAlarmCount > 0 && (
                  <span
                    className="text-[11px] font-mono-num"
                    style={{ color: currentPaletteMeta.primaryHex }}
                  >
                    ({activeAlarmCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      {/* Unboxed Battery Icon + % at Bottom-Left Corner */}
      <div
        className={`absolute bottom-3.5 left-4 z-20 pointer-events-auto flex items-center gap-1.5 transition-opacity duration-300 ${batteryColorClass} ${
          hideAllHud ? 'opacity-0 pointer-events-none' : 'opacity-90'
        }`}
        style={{ filter: 'drop-shadow(0 2px 6px rgba(2,5,21,0.65))' }}
        title={`Pin ${battery.level}%${battery.charging ? ' · Đang sạc' : ''}`}
      >
        <BatteryIcon className="w-5 h-5" />
        <span className="font-clock text-xs font-bold tabular-nums">
          {battery.level}%
        </span>
      </div>

      {/* Active Ringing Alarm Modal Overlay */}
      <AnimatePresence>
        {ringingAlarm && (
          <motion.div
            key="ringing-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/45 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{
                borderColor: `${currentPaletteMeta.primaryHex}99`,
                boxShadow: `0 0 60px ${currentPaletteMeta.primaryHex}55, inset 0 1px 0 rgba(255,255,255,0.12)`,
              }}
              className="w-full max-w-md rounded-3xl bg-[#08113d]/48 backdrop-blur-[10px] border-2 p-6 text-center space-y-5"
            >
              <div
                className="w-16 h-16 mx-auto rounded-full flex items-center justify-center animate-bounce"
                style={{
                  backgroundColor: `${currentPaletteMeta.primaryHex}33`,
                  border: `1px solid ${currentPaletteMeta.primaryHex}99`,
                }}
              >
                <BellRing className="w-8 h-8" style={{ color: currentPaletteMeta.primaryHex }} />
              </div>
              <div>
                <div className="font-clock text-4xl font-extrabold text-white">
                  {ringingAlarm.time}
                </div>
                <p className="mt-1 text-lg font-semibold" style={{ color: currentPaletteMeta.secondaryHex }}>
                  {ringingAlarm.label}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={snoozeAlarm}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b164d]/40 hover:bg-[#132370]/55 border border-indigo-300/25 backdrop-blur-[4px] text-sm font-semibold text-indigo-100 hover:text-white cursor-pointer transition-colors"
                >
                  Báo lại 5 phút [B]
                </button>
                <button
                  type="button"
                  onClick={dismissAlarm}
                  style={{
                    background: `linear-gradient(135deg, ${currentPaletteMeta.primaryHex}62, ${currentPaletteMeta.secondaryHex}52)`,
                    border: `1px solid ${currentPaletteMeta.primaryHex}b5`,
                    boxShadow: `0 0 22px ${currentPaletteMeta.primaryHex}44, inset 0 1px 0 rgba(255,255,255,0.2)`,
                  }}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold text-white backdrop-blur-[7px] cursor-pointer transition-all"
                >
                  Tắt báo thức [A]
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Timer Finished Modal Overlay (when user switched away from Timer screen) */}
      <AnimatePresence>
        {timerFinished && (weatherOpen || mode !== 'timer') && (
          <motion.div
            key="timer-ringing-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/38 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{
                borderColor: `${currentPaletteMeta.primaryHex}66`,
                boxShadow: `0 16px 48px rgba(2,5,21,0.6), 0 0 36px ${currentPaletteMeta.primaryHex}28, inset 0 1px 0 rgba(255,255,255,0.1)`,
              }}
              className="w-full max-w-sm rounded-2xl bg-[#08113d]/48 backdrop-blur-[10px] border p-6 text-center space-y-4"
            >
              <div
                className="w-14 h-14 mx-auto rounded-full flex items-center justify-center animate-bounce"
                style={{
                  backgroundColor: `${currentPaletteMeta.primaryHex}33`,
                  border: `1px solid ${currentPaletteMeta.primaryHex}99`,
                }}
              >
                <BellRing className="w-7 h-7" style={{ color: currentPaletteMeta.primaryHex }} />
              </div>
              <div>
                <div className="text-xl font-bold text-white">Hết giờ đếm ngược!</div>
                <p className="mt-1 text-xs sm:text-sm text-indigo-200/80">
                  Bộ đếm lùi đã hoàn tất thời gian cài đặt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (settings.buttonSound) synthAudio.playUiTick();
                  stopTimerRinging();
                  setTimerRemainingSeconds(timerTotalSeconds);
                }}
                style={{
                  background: `linear-gradient(135deg, ${currentPaletteMeta.primaryHex}62, ${currentPaletteMeta.secondaryHex}52)`,
                  border: `1px solid ${currentPaletteMeta.primaryHex}b5`,
                  boxShadow: `0 0 22px ${currentPaletteMeta.primaryHex}44, inset 0 1px 0 rgba(255,255,255,0.2)`,
                }}
                className="w-full min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold text-white backdrop-blur-[7px] cursor-pointer transition-all"
              >
                Tắt chuông [A / B]
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HUD Mode Cycle Toast Feedback (on X press) */}
      <AnimatePresence>
        {hudModeToast && (
          <motion.div
            key={hudModeToast}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            style={{
              borderColor: `${currentPaletteMeta.primaryHex}55`,
              boxShadow: `0 6px 20px rgba(2,5,21,0.22), 0 0 14px ${currentPaletteMeta.primaryHex}22, inset 0 1px 0 rgba(255,255,255,0.14)`,
            }}
            className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-xl bg-[#0a1445]/24 border backdrop-blur-[8px] text-xs sm:text-sm font-semibold text-white/95 whitespace-nowrap"
          >
            {hudModeToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exit Confirmation Modal (SELECT) — Synchronized translucent frosted glass */}
      <AnimatePresence>
        {exitConfirmOpen && (
          <motion.div
            key="exit-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setExitConfirmOpen(false)}
            className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/38 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              style={{
                borderColor: `${currentPaletteMeta.primaryHex}55`,
                boxShadow: '0 16px 48px rgba(2,5,21,0.6), inset 0 1px 0 rgba(255,255,255,0.1)',
              }}
              className="w-full max-w-sm rounded-2xl bg-[#08113d]/48 border p-6 text-center space-y-5 backdrop-blur-[10px]"
            >
              <div
                className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center"
                style={{
                  backgroundColor: `${currentPaletteMeta.primaryHex}26`,
                  border: `1px solid ${currentPaletteMeta.primaryHex}88`,
                }}
              >
                <Power className="w-6 h-6" style={{ color: currentPaletteMeta.primaryHex }} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Thoát ứng dụng?</h3>
                <p className="mt-1 text-xs sm:text-sm text-indigo-200/80">
                  Bạn có chắc chắn muốn đóng NEON85 Clock không?
                </p>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (settings.buttonSound) synthAudio.playUiTick();
                    setExitConfirmOpen(false);
                  }}
                  style={
                    exitFocusBtn === 'cancel'
                      ? {
                          outline: '2px solid rgba(255,255,255,0.88)',
                          outlineOffset: '2px',
                        }
                      : undefined
                  }
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#0b164d]/32 hover:bg-[#132370]/46 border border-indigo-300/20 text-sm font-semibold text-indigo-100 hover:text-white cursor-pointer transition-colors backdrop-blur-[4px]"
                >
                  Ở lại [B]
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExit}
                  style={{
                    background: `linear-gradient(135deg, ${currentPaletteMeta.primaryHex}58, ${currentPaletteMeta.secondaryHex}48)`,
                    border: `1px solid ${currentPaletteMeta.primaryHex}b5`,
                    boxShadow: `0 0 18px ${currentPaletteMeta.primaryHex}38, inset 0 1px 0 rgba(255,255,255,0.2)`,
                    ...(exitFocusBtn === 'confirm'
                      ? {
                          outline: '2px solid rgba(255,255,255,0.88)',
                          outlineOffset: '2px',
                        }
                      : {}),
                  }}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer transition-all backdrop-blur-[7px]"
                >
                  Thoát [A]
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Graceful Shutdown Overlay (if browser tab prevents window.close) */}
      <AnimatePresence>
        {appExited && (
          <motion.div
            key="app-exited-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={handleReopenFromExit}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#020410] text-center p-6 cursor-pointer"
          >
            <Power className="w-9 h-9 text-indigo-300/70" />
            <div className="text-lg font-bold text-white">Đã thoát ứng dụng NEON85</div>
            <p className="text-xs sm:text-sm text-indigo-200/70 max-w-sm">
              Nhấn nút bất kỳ hoặc chạm vào màn hình để mở lại đồng hồ.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenGuide={() => {
          setSettingsOpen(false);
          setGuideOpen(true);
        }}
        settings={settings}
        modalPortal={modalPortal}
        onUpdate={updateSettings}
        onRegisterX55={registerSettingsX55}
      />

      {/* X55 Button Guide Modal */}
      <X55GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        palette={settings.palette}
        buttonSound={settings.buttonSound}
        modalPortal={modalPortal}
        onRegisterX55={registerGuideX55}
      />

      {/* Dedicated Top-Level Modal Portal inside X55 Screen */}
      <div ref={setModalPortal} className="pointer-events-none absolute inset-0 z-50" />

      {/* Full-Screen 80s Retro CRT Scanline & Tube Vignette Overlay */}
      {settings.scanlines && !appExited && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[60] transition-opacity duration-300 ${
            settings.ecoMode ? 'opacity-75' : 'opacity-100'
          }`}
        >
          <div className="crt-scanlines absolute inset-0" />
          <div className="crt-vignette absolute inset-0" />
        </div>
      )}
    </div>
  );

  return (
    <SmoothThemeProvider value={currentPaletteMeta}>
      <X55Shell
        enabled={settings.x55Frame}
        palette={settings.palette}
        onX55Action={handleX55Action}
        onExitFrame={() => updateSettings({ x55Frame: false })}
      >
        {appSurface}
      </X55Shell>
    </SmoothThemeProvider>
  );
}
