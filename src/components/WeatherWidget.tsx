import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { NeonPalette, WeatherData, WeatherLocation, X55Button } from '../types/clock';
import {
  mapWmoCode,
  PRESET_WEATHER_CITIES,
  searchWeatherCities,
} from '../utils/weatherApi';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface WeatherTriggerProps {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  currentLocation: WeatherLocation;
  palette: NeonPalette;
  buttonSound: boolean;
  hidden?: boolean;
  onOpen: () => void;
}

interface WeatherViewProps {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  currentLocation: WeatherLocation;
  palette: NeonPalette;
  buttonSound: boolean;
  modalPortal: HTMLElement | null;
  onClose: () => void;
  onSelectLocation: (loc: WeatherLocation) => void;
  onUseGeolocation: () => void;
  onRefresh: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

const FORECAST_WEEKDAYS = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function formatForecastDate(dateStr: string, idx: number): { dayLabel: string; dateLabel: string } {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return { dayLabel: dateStr, dateLabel: '' };
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const dayLabel = idx === 0 ? 'Hôm nay' : FORECAST_WEEKDAYS[dt.getDay()];
  const dateLabel = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  return { dayLabel, dateLabel };
}

function WeatherIcon({ kind, className = 'w-5 h-5' }: { kind: string; className?: string }) {
  switch (kind) {
    case 'clear':
      return <Sun className={`${className} text-amber-300`} />;
    case 'partly':
      return <CloudSun className={`${className} text-amber-200`} />;
    case 'rain':
      return <CloudRain className={`${className} text-cyan-300`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-fuchsia-300`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-sky-200`} />;
    case 'fog':
      return <CloudFog className={`${className} text-indigo-200`} />;
    default:
      return <Cloud className={`${className} text-indigo-200`} />;
  }
}

export const WeatherTrigger: React.FC<WeatherTriggerProps> = ({
  weather,
  loading,
  error,
  currentLocation,
  palette,
  buttonSound,
  hidden = false,
  onOpen,
}) => {
  const theme = usePaletteTheme(palette);
  const desc = weather ? mapWmoCode(weather.weatherCode) : null;

  return (
    <button
      type="button"
      onClick={() => {
        if (buttonSound) synthAudio.playUiTick();
        onOpen();
      }}
      className={`flex items-center gap-2.5 px-1.5 py-1 rounded-xl transition-opacity text-left min-h-[40px] ${
        hidden ? 'opacity-0 pointer-events-none' : 'hover:opacity-85 cursor-pointer'
      }`}
      style={{ filter: 'drop-shadow(0 2px 8px rgba(2,5,21,0.58))' }}
      title="Mở thời tiết toàn màn hình (D-Pad ↑)"
    >
      {loading && !weather ? (
        <RefreshCw className="w-5 h-5 animate-spin" style={{ color: theme.primaryHex }} />
      ) : desc ? (
        <WeatherIcon kind={desc.kind} className="w-6 h-6 shrink-0" />
      ) : (
        <CloudSun className="w-6 h-6 text-indigo-300 shrink-0" />
      )}

      <div className="leading-tight">
        <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-white whitespace-nowrap">
          <span className="font-clock">
            {weather ? `${weather.temperature}°C` : error ? 'Ngoại tuyến' : '--°C'}
          </span>
          <span className="text-xs sm:text-sm font-medium text-indigo-100/90 max-w-[140px] truncate">
            {weather?.locationName ?? currentLocation.name}
          </span>
        </div>
        {desc && (
          <div className="text-[11px] text-indigo-100/80 whitespace-nowrap">
            {desc.label}
          </div>
        )}
      </div>
    </button>
  );
};

export const WeatherView: React.FC<WeatherViewProps> = ({
  weather,
  loading,
  error,
  currentLocation,
  palette,
  buttonSound,
  modalPortal,
  onClose,
  onSelectLocation,
  onUseGeolocation,
  onRefresh,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<WeatherLocation[]>([]);
  const [focusIdx, setFocusIdx] = useState(0);

  const desc = weather ? mapWmoCode(weather.weatherCode) : null;
  const cityList = results.length > 0 ? results : PRESET_WEATHER_CITIES;
  const totalMenuItems = 1 + cityList.length;

  useEffect(() => {
    if (locationMenuOpen) {
      setFocusIdx(0);
    }
  }, [locationMenuOpen, results.length]);

  useEffect(() => {
    if (!onRegisterX55) return;

    const handler = (btn: X55Button): boolean => {
      if (locationMenuOpen) {
        if (btn === 'UP') {
          if (buttonSound) synthAudio.playUiTick();
          setFocusIdx((prev) => (prev - 1 + totalMenuItems) % totalMenuItems);
          return true;
        }
        if (btn === 'DOWN') {
          if (buttonSound) synthAudio.playUiTick();
          setFocusIdx((prev) => (prev + 1) % totalMenuItems);
          return true;
        }
        if (btn === 'A') {
          if (buttonSound) synthAudio.playUiTick();
          if (focusIdx === 0) {
            onUseGeolocation();
            setLocationMenuOpen(false);
          } else {
            const picked = cityList[focusIdx - 1];
            if (picked) {
              onSelectLocation(picked);
              setResults([]);
              setQuery('');
              setLocationMenuOpen(false);
            }
          }
          return true;
        }
        if (btn === 'B' || btn === 'X') {
          if (buttonSound) synthAudio.playUiTick();
          setLocationMenuOpen(false);
          return true;
        }
        return true;
      }

      if (btn === 'X') {
        if (buttonSound) synthAudio.playUiTick();
        setLocationMenuOpen(true);
        return true;
      }
      if (btn === 'Y') {
        if (buttonSound) synthAudio.playUiTick();
        onRefresh();
        return true;
      }
      if (btn === 'B') {
        if (buttonSound) synthAudio.playUiTick();
        onClose();
        return true;
      }
      // Let L1 / R1 / L2 / R2 / START / SELECT fall through to App global controls!
      return false;
    };

    onRegisterX55(handler);
    return () => onRegisterX55(null);
  }, [
    locationMenuOpen,
    cityList,
    totalMenuItems,
    focusIdx,
    buttonSound,
    onSelectLocation,
    onUseGeolocation,
    onRefresh,
    onClose,
    onRegisterX55,
  ]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const list = await searchWeatherCities(query);
      setResults(list);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const forecast = weather?.daily ?? [];
  const weekMin = forecast.length > 0 ? Math.min(...forecast.map((d) => d.tempMin)) : 0;
  const weekMax = forecast.length > 0 ? Math.max(...forecast.map((d) => d.tempMax)) : 40;
  const tempSpan = Math.max(1, weekMax - weekMin);

  const locationPickerModal = (
    <AnimatePresence>
      {locationMenuOpen && (
        <motion.div
          key="weather-loc-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setLocationMenuOpen(false)}
          className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/48 backdrop-blur-[4px]"
        >
          <motion.div
            key="weather-loc-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ borderColor: `${theme.primaryHex}66` }}
            className="w-full max-w-md rounded-2xl bg-[#08113d]/72 border p-5 shadow-[0_18px_52px_rgba(2,5,21,0.68),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-[12px] space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <h3 className="text-base sm:text-lg font-bold text-white">Chọn vị trí thời tiết</h3>
              </div>
              <button
                type="button"
                onClick={() => setLocationMenuOpen(false)}
                aria-label="Đóng danh sách vị trí"
                className="p-1.5 rounded-lg text-indigo-300 hover:text-white hover:bg-[#111f66]/55 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-indigo-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm thành phố (VD: Đà Lạt, Tokyo...)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0b164d]/48 border border-indigo-300/24 text-sm text-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                style={{
                  backgroundColor: `${theme.primaryHex}3a`,
                  borderColor: `${theme.primaryHex}99`,
                }}
                className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold text-white cursor-pointer"
              >
                {searching ? 'Tìm...' : 'Tìm'}
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto neon-scroll space-y-1.5 pr-1">
              <button
                type="button"
                onClick={() => {
                  if (buttonSound) synthAudio.playUiTick();
                  onUseGeolocation();
                  setLocationMenuOpen(false);
                }}
                style={
                  focusIdx === 0
                    ? { borderColor: theme.accentHex, backgroundColor: `${theme.accentHex}24` }
                    : undefined
                }
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#0b164d]/38 hover:bg-[#132370]/55 border border-indigo-300/22 text-left text-sm text-indigo-100 cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Navigation className="w-4 h-4" style={{ color: theme.accentHex }} />
                  <span>Sử dụng định vị GPS hiện tại</span>
                </span>
                <span className="text-[11px] text-indigo-300/75">Tự động</span>
              </button>

              {cityList.map((city, idx) => {
                const isFocused = focusIdx === idx + 1;
                return (
                  <button
                    key={`${city.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      if (buttonSound) synthAudio.playUiTick();
                      onSelectLocation(city);
                      setResults([]);
                      setQuery('');
                      setLocationMenuOpen(false);
                    }}
                    style={
                      isFocused
                        ? {
                            borderColor: theme.accentHex,
                            backgroundColor: `${theme.primaryHex}2c`,
                          }
                        : undefined
                    }
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#0b164d]/38 hover:bg-[#132370]/55 border border-indigo-300/20 text-left text-sm text-indigo-100 cursor-pointer transition-colors"
                  >
                    <span className="font-medium">{city.name}</span>
                    {city.country && <span className="text-xs text-indigo-300/70">{city.country}</span>}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-indigo-200/70 flex items-center justify-between pt-0.5">
              <span>↑/↓ chọn vị trí · A xác nhận</span>
              <span>B đóng</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="w-full max-w-5xl mx-auto h-full flex flex-col justify-between px-5 sm:px-8 py-2 select-none overflow-hidden">
      {/* Top Transparent Header Bar (no dark curtain behind it — floats directly over SynthwaveBackdrop) */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (buttonSound) synthAudio.playUiTick();
              onClose();
            }}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/52 border border-indigo-300/22 text-xs sm:text-sm font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 backdrop-blur-[7px] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" style={{ color: theme.primaryHex }} />
            <span>Quay lại</span>
            <span className="font-clock text-[10px] opacity-65">[B]</span>
          </button>

          <div
            className="flex items-center gap-2 min-w-0"
            style={{ filter: 'drop-shadow(0 2px 10px rgba(2,5,21,0.62))' }}
          >
            <MapPin className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
            <span className="text-base sm:text-xl font-bold text-white truncate">
              {weather?.locationName ?? currentLocation.name}
              {currentLocation.country ? ` · ${currentLocation.country}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (buttonSound) synthAudio.playUiTick();
              onRefresh();
            }}
            aria-label="Làm mới thời tiết"
            title="Làm mới dữ liệu (Y)"
            className="min-h-[38px] px-3 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/52 border border-indigo-300/22 text-xs font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 backdrop-blur-[7px] cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Cập nhật [Y]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (buttonSound) synthAudio.playUiTick();
              setLocationMenuOpen(true);
            }}
            aria-label="Chọn vị trí thời tiết"
            title="Chọn thành phố / vị trí khác (X)"
            style={{
              background: `linear-gradient(135deg, ${theme.primaryHex}52, ${theme.secondaryHex}44)`,
              borderColor: `${theme.primaryHex}b5`,
              boxShadow: `0 0 18px ${theme.primaryHex}33`,
            }}
            className="min-h-[38px] px-3.5 rounded-xl border text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 backdrop-blur-[7px] cursor-pointer transition-all hover:brightness-110"
          >
            <MapPin className="w-4 h-4" />
            <span>Vị trí</span>
            <span className="font-clock text-[10px] opacity-75">[X]</span>
          </button>
        </div>
      </div>

      {/* Center Hero Weather — Completely Transparent Over Live Backdrop */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center py-1">
        {error && (
          <div className="mb-3 rounded-xl bg-rose-500/20 border border-rose-400/35 backdrop-blur-[6px] px-4 py-2 text-xs text-rose-100">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-10">
          <div
            className="relative flex items-center justify-center"
            style={{
              filter: `drop-shadow(0 6px 28px rgba(2,5,21,0.52)) drop-shadow(0 0 28px ${theme.accentHex}55)`,
            }}
          >
            {loading && !weather ? (
              <RefreshCw className="w-24 h-24 sm:w-28 sm:h-28 animate-spin" style={{ color: theme.primaryHex }} />
            ) : (
              <WeatherIcon
                kind={desc?.kind ?? 'partly'}
                className="w-24 h-24 sm:w-32 sm:h-32"
              />
            )}
          </div>

          <div
            className="flex flex-col items-center sm:items-start text-center sm:text-left"
            style={{ filter: 'drop-shadow(0 4px 16px rgba(2,5,21,0.52))' }}
          >
            <div
              className="font-clock font-black text-white leading-none tabular-nums"
              style={{
                fontSize: 'clamp(4rem, min(13cqw, 22cqh), 6.8rem)',
                textShadow: `0 4px 28px rgba(2,5,21,0.55), 0 0 36px ${theme.primaryHex}55`,
              }}
            >
              {weather ? `${weather.temperature}°C` : '--°C'}
            </div>

            <div
              className="mt-1.5 text-xl sm:text-2xl font-bold tracking-wide"
              style={{ color: theme.primaryHex }}
            >
              {weather && desc
                ? desc.label
                : loading
                ? 'Đang cập nhật dữ liệu...'
                : 'Chưa có dữ liệu trực tuyến'}
            </div>

            {weather && (
              <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs sm:text-sm text-indigo-50/90">
                <span>Cảm giác như {weather.apparentTemperature}°C</span>
                <span className="text-indigo-200/45">·</span>
                <span className="flex items-center gap-1.5">
                  <Droplets className="w-4 h-4" style={{ color: theme.accentHex }} />
                  Độ ẩm {weather.humidity}%
                </span>
                <span className="text-indigo-200/45">·</span>
                <span className="flex items-center gap-1.5">
                  <Wind className="w-4 h-4" style={{ color: theme.secondaryHex }} />
                  Gió {weather.windSpeed} km/h
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 5-Day Forecast Strip — Frosted Translucent Glass Matching World Map */}
      <div className="shrink-0 pb-1">
        <div
          className="text-xs font-semibold tracking-wider text-indigo-100/85 mb-2 flex items-center justify-between"
          style={{ filter: 'drop-shadow(0 1px 6px rgba(2,5,21,0.55))' }}
        >
          <span>Dự báo 5 ngày tới</span>
          <span className="hidden sm:inline text-[11px] text-indigo-100/70">
            Nhấn [X] hoặc icon Vị trí để đổi thành phố
          </span>
        </div>

        {forecast.length > 0 ? (
          <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
            {forecast.map((day, idx) => {
              const dayDesc = mapWmoCode(day.weatherCode);
              const { dayLabel, dateLabel } = formatForecastDate(day.date, idx);
              const leftPct = ((day.tempMin - weekMin) / tempSpan) * 100;
              const widthPct = Math.max(14, ((day.tempMax - day.tempMin) / tempSpan) * 100);

              return (
                <div
                  key={day.date}
                  style={
                    idx === 0
                      ? {
                          borderColor: `${theme.primaryHex}88`,
                          backgroundColor: `${theme.primaryHex}1c`,
                        }
                      : undefined
                  }
                  className="rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] px-3 py-2.5 flex flex-col items-center text-center shadow-[0_8px_22px_rgba(2,5,21,0.28)]"
                >
                  <div className="text-xs sm:text-sm font-bold text-white">{dayLabel}</div>
                  <div className="text-[11px] text-indigo-200/70 mb-1.5">{dateLabel}</div>

                  <WeatherIcon kind={dayDesc.kind} className="w-7 h-7 sm:w-8 sm:h-8 my-0.5" />

                  <div className="text-[11px] text-indigo-100/85 truncate max-w-full mt-1">
                    {dayDesc.label}
                  </div>

                  <div className="w-full mt-2 flex items-center justify-between text-xs font-clock font-bold tabular-nums">
                    <span className="text-indigo-200/80">{day.tempMin}°</span>
                    <span className="text-white">{day.tempMax}°</span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-indigo-950/65 mt-1.5 relative overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{
                        left: `${Math.min(86, leftPct)}%`,
                        width: `${Math.min(100 - Math.min(86, leftPct), widthPct)}%`,
                        background: `linear-gradient(90deg, ${theme.accentHex}, ${theme.primaryHex})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] py-5 text-center text-xs text-indigo-100/80">
            {loading ? 'Đang tải dự báo 5 ngày...' : 'Chưa có dữ liệu dự báo 5 ngày'}
          </div>
        )}
      </div>

      {modalPortal ? createPortal(locationPickerModal, modalPortal) : locationPickerModal}
    </div>
  );
};
