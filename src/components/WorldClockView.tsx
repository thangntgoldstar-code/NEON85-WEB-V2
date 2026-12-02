import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Globe, MapPin, Moon, Plus, Search, Sun, Trash2, X } from 'lucide-react';
import { NeonPalette, WorldCity, X55Button } from '../types/clock';
import { synthAudio } from '../utils/synthAudio';
import { usePaletteTheme } from '../utils/smoothTheme';

interface WorldClockViewProps {
  now: Date;
  cities: WorldCity[];
  is24Hour: boolean;
  palette: NeonPalette;
  buttonSound: boolean;
  modalPortal: HTMLElement | null;
  onAddCity: (city: WorldCity) => void;
  onRemoveCity: (id: string) => void;
  onBackToClock?: () => void;
  onRegisterX55?: (handler: ((btn: X55Button) => boolean) | null) => void;
}

interface CatalogCity extends WorldCity {
  lat: number;
  lng: number;
}

const CATALOG_TIMEZONES: CatalogCity[] = [
  // Châu Á
  { id: 'Asia/Ho_Chi_Minh', name: 'TP. Hồ Chí Minh', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 10.82, lng: 106.63 },
  { id: 'Asia/Bangkok', name: 'Bangkok', country: 'Thái Lan', timezone: 'Asia/Bangkok', lat: 13.75, lng: 100.5 },
  { id: 'Asia/Singapore', name: 'Singapore', country: 'Singapore', timezone: 'Asia/Singapore', lat: 1.35, lng: 103.82 },
  { id: 'Asia/Kuala_Lumpur', name: 'Kuala Lumpur', country: 'Malaysia', timezone: 'Asia/Kuala_Lumpur', lat: 3.14, lng: 101.69 },
  { id: 'Asia/Jakarta', name: 'Jakarta', country: 'Indonesia', timezone: 'Asia/Jakarta', lat: -6.21, lng: 106.85 },
  { id: 'Asia/Manila', name: 'Manila', country: 'Philippines', timezone: 'Asia/Manila', lat: 14.6, lng: 120.98 },
  { id: 'Asia/Hong_Kong', name: 'Hồng Kông', country: 'Trung Quốc', timezone: 'Asia/Hong_Kong', lat: 22.32, lng: 114.17 },
  { id: 'Asia/Taipei', name: 'Đài Bắc', country: 'Đài Loan', timezone: 'Asia/Taipei', lat: 25.03, lng: 121.57 },
  { id: 'Asia/Shanghai', name: 'Thượng Hải', country: 'Trung Quốc', timezone: 'Asia/Shanghai', lat: 31.23, lng: 121.47 },
  { id: 'Asia/Tokyo', name: 'Tokyo', country: 'Nhật Bản', timezone: 'Asia/Tokyo', lat: 35.68, lng: 139.69 },
  { id: 'Asia/Seoul', name: 'Seoul', country: 'Hàn Quốc', timezone: 'Asia/Seoul', lat: 37.56, lng: 126.97 },
  { id: 'Asia/Kolkata', name: 'Mumbai', country: 'Ấn Độ', timezone: 'Asia/Kolkata', lat: 19.07, lng: 72.88 },
  { id: 'Asia/Kathmandu', name: 'Kathmandu', country: 'Nepal', timezone: 'Asia/Kathmandu', lat: 27.72, lng: 85.32 },
  { id: 'Asia/Almaty', name: 'Almaty', country: 'Kazakhstan', timezone: 'Asia/Almaty', lat: 43.24, lng: 76.89 },
  { id: 'Asia/Tashkent', name: 'Tashkent', country: 'Uzbekistan', timezone: 'Asia/Tashkent', lat: 41.3, lng: 69.24 },
  { id: 'Asia/Dubai', name: 'Dubai', country: 'UAE', timezone: 'Asia/Dubai', lat: 25.2, lng: 55.27 },
  { id: 'Asia/Riyadh', name: 'Riyadh', country: 'Ả Rập Xê Út', timezone: 'Asia/Riyadh', lat: 24.71, lng: 46.68 },
  { id: 'Asia/Jerusalem', name: 'Jerusalem', country: 'Israel', timezone: 'Asia/Jerusalem', lat: 31.77, lng: 35.21 },

  // Châu Âu
  { id: 'Europe/Istanbul', name: 'Istanbul', country: 'Thổ Nhĩ Kỳ', timezone: 'Europe/Istanbul', lat: 41.01, lng: 28.98 },
  { id: 'Europe/Athens', name: 'Athens', country: 'Hy Lạp', timezone: 'Europe/Athens', lat: 37.98, lng: 23.73 },
  { id: 'Europe/Moscow', name: 'Moscow', country: 'Nga', timezone: 'Europe/Moscow', lat: 55.75, lng: 37.62 },
  { id: 'Europe/Stockholm', name: 'Stockholm', country: 'Thụy Điển', timezone: 'Europe/Stockholm', lat: 59.33, lng: 18.07 },
  { id: 'Europe/Warsaw', name: 'Warsaw', country: 'Ba Lan', timezone: 'Europe/Warsaw', lat: 52.23, lng: 21.01 },
  { id: 'Europe/Vienna', name: 'Vienna', country: 'Áo', timezone: 'Europe/Vienna', lat: 48.21, lng: 16.37 },
  { id: 'Europe/Rome', name: 'Rome', country: 'Ý', timezone: 'Europe/Rome', lat: 41.9, lng: 12.5 },
  { id: 'Europe/Berlin', name: 'Berlin', country: 'Đức', timezone: 'Europe/Berlin', lat: 52.52, lng: 13.4 },
  { id: 'Europe/Zurich', name: 'Zurich', country: 'Thụy Sĩ', timezone: 'Europe/Zurich', lat: 47.37, lng: 8.54 },
  { id: 'Europe/Amsterdam', name: 'Amsterdam', country: 'Hà Lan', timezone: 'Europe/Amsterdam', lat: 52.37, lng: 4.9 },
  { id: 'Europe/Paris', name: 'Paris', country: 'Pháp', timezone: 'Europe/Paris', lat: 48.85, lng: 2.35 },
  { id: 'Europe/Madrid', name: 'Madrid', country: 'Tây Ban Nha', timezone: 'Europe/Madrid', lat: 40.42, lng: -3.7 },
  { id: 'Europe/Lisbon', name: 'Lisbon', country: 'Bồ Đào Nha', timezone: 'Europe/Lisbon', lat: 38.72, lng: -9.14 },
  { id: 'Europe/London', name: 'London', country: 'Anh', timezone: 'Europe/London', lat: 51.5, lng: -0.12 },
  { id: 'Europe/Dublin', name: 'Dublin', country: 'Ireland', timezone: 'Europe/Dublin', lat: 53.35, lng: -6.26 },
  { id: 'Atlantic/Reykjavik', name: 'Reykjavik', country: 'Iceland', timezone: 'Atlantic/Reykjavik', lat: 64.15, lng: -21.94 },

  // Châu Phi
  { id: 'Africa/Cairo', name: 'Cairo', country: 'Ai Cập', timezone: 'Africa/Cairo', lat: 30.04, lng: 31.24 },
  { id: 'Africa/Addis_Ababa', name: 'Addis Ababa', country: 'Ethiopia', timezone: 'Africa/Addis_Ababa', lat: 9.03, lng: 38.74 },
  { id: 'Africa/Nairobi', name: 'Nairobi', country: 'Kenya', timezone: 'Africa/Nairobi', lat: -1.29, lng: 36.82 },
  { id: 'Africa/Johannesburg', name: 'Johannesburg', country: 'Nam Phi', timezone: 'Africa/Johannesburg', lat: -26.2, lng: 28.04 },
  { id: 'Africa/Lagos', name: 'Lagos', country: 'Nigeria', timezone: 'Africa/Lagos', lat: 6.52, lng: 3.38 },
  { id: 'Africa/Casablanca', name: 'Casablanca', country: 'Ma-rốc', timezone: 'Africa/Casablanca', lat: 33.57, lng: -7.59 },
  { id: 'Africa/Dakar', name: 'Dakar', country: 'Senegal', timezone: 'Africa/Dakar', lat: 14.72, lng: -17.47 },

  // Bắc & Trung Mỹ
  { id: 'America/New_York', name: 'New York', country: 'Hoa Kỳ', timezone: 'America/New_York', lat: 40.71, lng: -74.0 },
  { id: 'America/Toronto', name: 'Toronto', country: 'Canada', timezone: 'America/Toronto', lat: 43.65, lng: -79.38 },
  { id: 'America/Chicago', name: 'Chicago', country: 'Hoa Kỳ', timezone: 'America/Chicago', lat: 41.88, lng: -87.63 },
  { id: 'America/Mexico_City', name: 'Mexico City', country: 'Mexico', timezone: 'America/Mexico_City', lat: 19.43, lng: -99.13 },
  { id: 'America/Denver', name: 'Denver', country: 'Hoa Kỳ', timezone: 'America/Denver', lat: 39.74, lng: -104.99 },
  { id: 'America/Phoenix', name: 'Phoenix', country: 'Hoa Kỳ', timezone: 'America/Phoenix', lat: 33.45, lng: -112.07 },
  { id: 'America/Los_Angeles', name: 'Los Angeles', country: 'Hoa Kỳ', timezone: 'America/Los_Angeles', lat: 34.05, lng: -118.24 },
  { id: 'America/Vancouver', name: 'Vancouver', country: 'Canada', timezone: 'America/Vancouver', lat: 49.28, lng: -123.12 },
  { id: 'America/Anchorage', name: 'Anchorage', country: 'Hoa Kỳ', timezone: 'America/Anchorage', lat: 61.22, lng: -149.9 },
  { id: 'Pacific/Honolulu', name: 'Honolulu', country: 'Hawaii', timezone: 'Pacific/Honolulu', lat: 21.3, lng: -157.86 },

  // Nam Mỹ
  { id: 'America/Bogota', name: 'Bogotá', country: 'Colombia', timezone: 'America/Bogota', lat: 4.71, lng: -74.07 },
  { id: 'America/Lima', name: 'Lima', country: 'Peru', timezone: 'America/Lima', lat: -12.05, lng: -77.04 },
  { id: 'America/Santiago', name: 'Santiago', country: 'Chile', timezone: 'America/Santiago', lat: -33.45, lng: -70.67 },
  { id: 'America/Argentina/Buenos_Aires', name: 'Buenos Aires', country: 'Argentina', timezone: 'America/Argentina/Buenos_Aires', lat: -34.6, lng: -58.38 },
  { id: 'America/Sao_Paulo', name: 'São Paulo', country: 'Brazil', timezone: 'America/Sao_Paulo', lat: -23.55, lng: -46.63 },

  // Châu Đại Dương & Thái Bình Dương
  { id: 'Australia/Perth', name: 'Perth', country: 'Úc', timezone: 'Australia/Perth', lat: -31.95, lng: 115.86 },
  { id: 'Australia/Sydney', name: 'Sydney', country: 'Úc', timezone: 'Australia/Sydney', lat: -33.87, lng: 151.21 },
  { id: 'Australia/Melbourne', name: 'Melbourne', country: 'Úc', timezone: 'Australia/Melbourne', lat: -37.81, lng: 144.96 },
  { id: 'Pacific/Auckland', name: 'Auckland', country: 'New Zealand', timezone: 'Pacific/Auckland', lat: -36.85, lng: 174.76 },
  { id: 'Pacific/Fiji', name: 'Suva', country: 'Fiji', timezone: 'Pacific/Fiji', lat: -18.14, lng: 178.44 },
];

type LngLatPoly = Array<[number, number]>;

const CONTINENT_POLYGONS: LngLatPoly[] = [
  // North America
  [[-168, 65], [-162, 70], [-138, 69], [-122, 72], [-95, 70], [-82, 64], [-66, 60], [-54, 48], [-67, 44], [-76, 35], [-81, 25], [-88, 21], [-97, 26], [-96, 19], [-84, 10], [-78, 8], [-84, 12], [-92, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 41], [-125, 49], [-135, 57], [-152, 60], [-166, 61]],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 70], [-18, 80], [-45, 83], [-68, 77], [-56, 68]],
  // South America
  [[-78, 9], [-72, 12], [-61, 10], [-50, 2], [-35, -6], [-39, -15], [-41, -22], [-52, -33], [-63, -41], [-68, -54], [-74, -53], [-73, -40], [-71, -28], [-70, -18], [-78, -12], [-81, -5]],
  // Europe
  [[-9, 37], [-9, 43], [-2, 43], [2, 49], [8, 54], [6, 60], [12, 68], [28, 71], [42, 67], [56, 66], [52, 52], [40, 46], [30, 45], [24, 38], [18, 40], [14, 45], [8, 44], [3, 42], [-5, 36]],
  // UK & Ireland
  [[-10, 51], [-6, 58], [1, 57], [2, 51], [-5, 50]],
  // Africa
  [[-17, 15], [-13, 28], [-6, 35], [10, 37], [12, 33], [25, 31], [33, 31], [43, 12], [51, 12], [49, 3], [40, -6], [40, -16], [34, -26], [26, -34], [18, -34], [14, -22], [12, -12], [9, 4], [2, 6], [-8, 5], [-14, 10]],
  // Madagascar
  [[44, -25], [47, -25], [50, -14], [47, -13]],
  // Asia
  [[28, 41], [42, 43], [52, 40], [56, 52], [60, 68], [85, 73], [110, 75], [140, 72], [172, 66], [164, 58], [145, 54], [140, 44], [129, 35], [122, 38], [121, 30], [114, 22], [108, 16], [109, 10], [103, 2], [99, 12], [96, 17], [90, 22], [80, 8], [72, 20], [66, 25], [57, 26], [48, 30], [38, 20], [43, 13], [34, 29]],
  // Japan
  [[130, 31], [136, 34], [141, 38], [145, 44], [140, 43], [136, 37], [131, 34]],
  // SE Asia Maritime
  [[96, 5], [106, -7], [118, -8], [127, -6], [126, 16], [120, 18], [115, 6], [104, -2]],
  // Australia
  [[114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18], [153, -27], [150, -37], [140, -38], [132, -32], [122, -34], [115, -34], [114, -28]],
  // New Zealand
  [[167, -46], [173, -43], [178, -37], [174, -35], [172, -41], [166, -45]],
];

function pointInPoly(lng: number, lat: number, poly: LngLatPoly): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function projectToMap(lng: number, lat: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((84 - lat) / 142) * 430 + 10;
  return { x, y };
}

function getCityTimeInfo(now: Date, timeZone: string, is24Hour: boolean) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour24 = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';

  const displayHour = is24Hour ? hour24 : hour24 % 12 || 12;
  const period = is24Hour ? '' : hour24 >= 12 ? 'PM' : 'AM';
  const timeStr = `${String(displayHour).padStart(2, '0')}:${minute}`;

  const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
  const dateLabel = dateFormatter.format(now);

  const localAsUtc = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    now.getMinutes()
  );
  const targetParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const y = Number(targetParts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
  const m = Number(targetParts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1);
  const d = Number(targetParts.find((p) => p.type === 'day')?.value ?? now.getDate());
  const h = Number(targetParts.find((p) => p.type === 'hour')?.value ?? now.getHours()) % 24;
  const min = Number(targetParts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
  const targetAsUtc = Date.UTC(y, m - 1, d, h, min);
  const diffHours = Math.round((targetAsUtc - localAsUtc) / 3600000);
  const offsetText =
    diffHours === 0 ? 'Cùng giờ địa phương' : `${diffHours > 0 ? '+' : ''}${diffHours} giờ`;

  const isDay = hour24 >= 6 && hour24 < 18;

  return { timeStr, period, dateLabel, offsetText, isDay };
}

export const WorldClockView: React.FC<WorldClockViewProps> = ({
  now,
  cities,
  is24Hour,
  palette,
  buttonSound,
  modalPortal,
  onAddCity,
  onRemoveCity,
  onBackToClock,
  onRegisterX55,
}) => {
  const theme = usePaletteTheme(palette);
  const [subView, setSubView] = useState<'list' | 'map'>('list');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedMapCity, setSelectedMapCity] = useState<CatalogCity>(CATALOG_TIMEZONES[0]);
  const [search, setSearch] = useState('');

  const [focusedCityIdx, setFocusedCityIdx] = useState(0);
  const [searchFocusIdx, setSearchFocusIdx] = useState(0);
  const cityCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const searchItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [mapSize, setMapSize] = useState<{ w: number; h: number }>({ w: 1180, h: 460 });

  useEffect(() => {
    if (subView !== 'map') return;
    const el = mapContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMapSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [subView]);

  // High-resolution dot-matrix world continents (no box, floats straight over synthwave sky)
  const worldDots = useMemo(() => {
    const dots: Array<{ x: number; y: number }> = [];
    for (let lat = 80; lat >= -56; lat -= 2.8) {
      for (let lng = -176; lng <= 178; lng += 2.9) {
        if (CONTINENT_POLYGONS.some((poly) => pointInPoly(lng, lat, poly))) {
          dots.push(projectToMap(lng, lat));
        }
      }
    }
    return dots;
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATALOG_TIMEZONES.filter(
      (item) =>
        !cities.some((c) => c.timezone === item.timezone) &&
        (item.name.toLowerCase().includes(q) ||
          item.country.toLowerCase().includes(q) ||
          item.timezone.toLowerCase().includes(q))
    );
  }, [cities, search]);

  useEffect(() => {
    if (cities.length === 0) {
      setFocusedCityIdx(0);
    } else if (focusedCityIdx >= cities.length) {
      setFocusedCityIdx(cities.length - 1);
    }
  }, [cities.length, focusedCityIdx]);

  useEffect(() => {
    const city = cities[focusedCityIdx];
    if (city && subView === 'list') {
      cityCardRefs.current[city.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focusedCityIdx, cities, subView]);

  useEffect(() => {
    setSearchFocusIdx(0);
  }, [search, searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const item = filteredCatalog[searchFocusIdx];
    if (item) {
      searchItemRefs.current[item.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [searchFocusIdx, filteredCatalog, searchOpen]);

  const openMapView = () => {
    if (buttonSound) synthAudio.playUiTick();
    const firstAvailable =
      CATALOG_TIMEZONES.find((c) => !cities.some((added) => added.timezone === c.timezone)) ??
      CATALOG_TIMEZONES[0];
    setSelectedMapCity(firstAvailable);
    setSubView('map');
  };

  const handleAddCatalogCity = (city: CatalogCity) => {
    if (cities.some((c) => c.timezone === city.timezone)) return;
    if (buttonSound) synthAudio.playUiTick();
    onAddCity({
      id: city.id,
      name: city.name,
      country: city.country,
      timezone: city.timezone,
    });
    setSearchOpen(false);
    setSearch('');
    setSubView('list');
  };

  const jumpMapCity = (dir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => {
    if (buttonSound) synthAudio.playUiTick();
    const cur = projectToMap(selectedMapCity.lng, selectedMapCity.lat);
    const vx = dir === 'RIGHT' ? 1 : dir === 'LEFT' ? -1 : 0;
    const vy = dir === 'DOWN' ? 1 : dir === 'UP' ? -1 : 0;

    let bestCity: CatalogCity | null = null;
    let bestScore = Infinity;

    for (const c of CATALOG_TIMEZONES) {
      if (c.id === selectedMapCity.id) continue;
      const p = projectToMap(c.lng, c.lat);
      const dx = p.x - cur.x;
      const dy = p.y - cur.y;
      const dot = dx * vx + dy * vy;
      if (dot > 10) {
        const perp = Math.abs(dx * vy - dy * vx);
        const score = dot + perp * 2.1;
        if (score < bestScore) {
          bestScore = score;
          bestCity = c;
        }
      }
    }

    if (!bestCity) {
      // Wrap to opposite edge when reaching boundary
      const others = CATALOG_TIMEZONES.filter((c) => c.id !== selectedMapCity.id);
      if (others.length > 0) {
        bestCity = others.reduce((acc, c) => {
          const p = projectToMap(c.lng, c.lat);
          const ap = projectToMap(acc.lng, acc.lat);
          if (dir === 'RIGHT') return p.x < ap.x ? c : acc;
          if (dir === 'LEFT') return p.x > ap.x ? c : acc;
          if (dir === 'DOWN') return p.y < ap.y ? c : acc;
          return p.y > ap.y ? c : acc;
        }, others[0]);
      }
    }

    if (bestCity) {
      setSelectedMapCity(bestCity);
    }
  };

  const x55HandlerRef = useRef<(btn: X55Button) => boolean>(() => false);
  x55HandlerRef.current = (btn: X55Button): boolean => {
    if (searchOpen) {
      if (btn === 'B' || btn === 'START') {
        if (buttonSound) synthAudio.playUiTick();
        setSearchOpen(false);
        return true;
      }
      if (btn === 'SELECT') return false;
      if (btn === 'UP' || btn === 'DOWN') {
        if (filteredCatalog.length > 0) {
          if (buttonSound) synthAudio.playUiTick();
          const delta = btn === 'UP' ? -1 : 1;
          setSearchFocusIdx((i) => (i + delta + filteredCatalog.length) % filteredCatalog.length);
        }
        return true;
      }
      if (btn === 'A') {
        const target = filteredCatalog[searchFocusIdx];
        if (target) handleAddCatalogCity(target);
        return true;
      }
      return true;
    }

    if (subView === 'map') {
      if (btn === 'B') {
        if (buttonSound) synthAudio.playUiTick();
        setSubView('list');
        return true;
      }
      if (btn === 'X') {
        if (buttonSound) synthAudio.playUiTick();
        setSearchOpen(true);
        return true;
      }
      if (btn === 'A') {
        handleAddCatalogCity(selectedMapCity);
        return true;
      }
      if (btn === 'UP' || btn === 'DOWN' || btn === 'LEFT' || btn === 'RIGHT') {
        jumpMapCity(btn);
        return true;
      }
      return false;
    }

    // List view
    if (btn === 'B' && onBackToClock) {
      if (buttonSound) synthAudio.playUiTick();
      onBackToClock();
      return true;
    }
    if (btn === 'X') {
      openMapView();
      return true;
    }

    if (cities.length === 0) {
      if (btn === 'A') {
        openMapView();
        return true;
      }
      return false;
    }

    if (btn === 'Y') {
      const target = cities[focusedCityIdx];
      if (target) {
        if (buttonSound) synthAudio.playUiTick();
        onRemoveCity(target.id);
      }
      return true;
    }

    if (btn === 'LEFT' || btn === 'RIGHT' || btn === 'UP' || btn === 'DOWN') {
      if (buttonSound) synthAudio.playUiTick();
      const step = btn === 'LEFT' ? -1 : btn === 'RIGHT' ? 1 : btn === 'UP' ? -3 : 3;
      setFocusedCityIdx((i) => {
        const next = i + step;
        if (next < 0) return (i - 1 + cities.length) % cities.length;
        if (next >= cities.length) return (i + 1) % cities.length;
        return next;
      });
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (!onRegisterX55) return;
    onRegisterX55((btn) => x55HandlerRef.current(btn));
    return () => onRegisterX55(null);
  }, [onRegisterX55]);

  const selectedCityAdded = cities.some((c) => c.timezone === selectedMapCity.timezone);
  const selectedCityInfo = getCityTimeInfo(now, selectedMapCity.timezone, is24Hour);
  const selectedCoords = projectToMap(selectedMapCity.lng, selectedMapCity.lat);

  // Search Overlay Modal (toggled from Search icon on the Full-Screen Map)
  const searchModalContent = (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          key="world-search-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setSearchOpen(false)}
          className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#020515]/38 backdrop-blur-[2px]"
        >
          <motion.div
            key="world-search-card"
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
                <Search className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <h3 className="text-base sm:text-lg font-bold text-white">Tìm kiếm thành phố / Múi giờ</h3>
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Đóng tìm kiếm"
                className="p-1.5 text-indigo-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-indigo-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                placeholder="Tìm thành phố (VD: Tokyo, London, Paris...)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0b164d]/36 backdrop-blur-[4px] border border-indigo-300/24 text-sm text-white focus:outline-none"
                style={{ borderColor: search ? theme.primaryHex : undefined }}
              />
            </div>

            <div className="max-h-64 overflow-y-auto neon-scroll space-y-1.5 pr-1">
              {filteredCatalog.length === 0 ? (
                <p className="text-center text-sm text-indigo-300/70 py-6">
                  Không tìm thấy thành phố phù hợp
                </p>
              ) : (
                filteredCatalog.map((item, idx) => {
                  const preview = getCityTimeInfo(now, item.timezone, is24Hour);
                  const focused = idx === searchFocusIdx;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        searchItemRefs.current[item.id] = el;
                      }}
                      type="button"
                      onClick={() => handleAddCatalogCity(item)}
                      style={
                        focused
                          ? {
                              borderColor: `${theme.accentHex}cc`,
                              backgroundColor: `${theme.primaryHex}22`,
                            }
                          : undefined
                      }
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0b164d]/32 border border-indigo-300/20 hover:border-indigo-200/38 hover:bg-[#132370]/46 backdrop-blur-[4px] text-left transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{item.name}</div>
                        <div className="text-xs text-indigo-300/70">{item.country}</div>
                      </div>
                      <span className="font-clock text-sm font-bold" style={{ color: theme.primaryHex }}>
                        {preview.timeStr} {preview.period}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="w-full h-full flex flex-col justify-center overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        {subView === 'list' ? (
          <motion.div
            key="world-list-screen"
            initial={{ x: -80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -80, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col items-center"
          >
            <div className="w-full flex items-center justify-between mb-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-wide">Giờ quốc tế</h2>
                <p className="text-xs sm:text-sm text-indigo-200/75">
                  Theo dõi đồng thời nhiều múi giờ tùy chỉnh
                </p>
              </div>

              <button
                type="button"
                onClick={openMapView}
                className="min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-sm sm:text-base text-white flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-[7px]"
                style={{
                  background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
                  border: `1px solid ${theme.primaryHex}b5`,
                  boxShadow: `0 0 22px ${theme.primaryHex}3a, inset 0 1px 0 rgba(255,255,255,0.22)`,
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Thêm múi giờ</span>
                <span className="font-clock text-[10px] opacity-75">[X]</span>
              </button>
            </div>

            {cities.length === 0 ? (
              <div className="w-full py-16 rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] shadow-[0_8px_24px_rgba(2,5,21,0.36),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col items-center justify-center text-center">
                <Globe className="w-10 h-10 mb-3 opacity-70" style={{ color: theme.accentHex }} />
                <p className="text-indigo-100 font-medium text-lg">Chưa có múi giờ quốc tế nào</p>
              </div>
            ) : (
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[390px] overflow-y-auto neon-scroll pr-1 p-1">
                {cities.map((city, idx) => {
                  const info = getCityTimeInfo(now, city.timezone, is24Hour);
                  const isFocused = idx === focusedCityIdx;
                  return (
                    <div
                      key={city.id}
                      ref={(el) => {
                        cityCardRefs.current[city.id] = el;
                      }}
                      onClick={() => setFocusedCityIdx(idx)}
                      style={
                        isFocused
                          ? {
                              borderColor: `${theme.accentHex}cc`,
                              boxShadow: `0 8px 24px rgba(2,5,21,0.42), 0 0 20px ${theme.accentHex}2a, inset 0 1px 0 rgba(255,255,255,0.14)`,
                            }
                          : undefined
                      }
                      className={`relative group rounded-2xl bg-[#0a1445]/34 border backdrop-blur-[7px] p-5 transition-all ${
                        isFocused
                          ? ''
                          : 'border-indigo-300/22 shadow-[0_8px_24px_rgba(2,5,21,0.36),inset_0_1px_0_rgba(255,255,255,0.08)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {info.isDay ? (
                              <Sun className="w-5 h-5 text-amber-300 shrink-0" />
                            ) : (
                              <Moon className="w-5 h-5 shrink-0" style={{ color: theme.accentHex }} />
                            )}
                            <h3 className="text-lg font-bold text-white truncate">{city.name}</h3>
                          </div>
                          <p className="text-xs text-indigo-200/75 truncate mt-0.5">
                            {city.country} · {info.offsetText}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (buttonSound) synthAudio.playUiTick();
                            onRemoveCity(city.id);
                          }}
                          aria-label={`Xóa ${city.name}`}
                          className="p-1.5 rounded-lg text-indigo-300/50 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-clock text-4xl sm:text-5xl font-extrabold text-white">
                            {info.timeStr}
                          </span>
                          {info.period && (
                            <span
                              className="font-clock text-sm font-semibold"
                              style={{ color: theme.primaryHex }}
                            >
                              {info.period}
                            </span>
                          )}
                        </div>
                        <span className="text-xs sm:text-sm text-indigo-200/80">{info.dateLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          /* FULL-SCREEN BORDERLESS DOTTED WORLD MAP — Maximized across remaining X55 viewport */
          <motion.div
            key="world-map-screen"
            initial={{ x: 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 80, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full h-full px-2 sm:px-4 flex flex-col justify-between pb-1"
          >
            {/* Floating Top Corner Controls so World Map spans full height */}
            <div className="pointer-events-none absolute top-0.5 inset-x-3 sm:inset-x-5 z-20 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (buttonSound) synthAudio.playUiTick();
                  setSubView('list');
                }}
                className="pointer-events-auto min-h-[38px] px-3.5 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 text-xs sm:text-sm font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" style={{ color: theme.primaryHex }} />
                <span>Giờ quốc tế</span>
                <span className="font-clock text-[10px] opacity-65">[B]</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (buttonSound) synthAudio.playUiTick();
                  setSearchOpen(true);
                }}
                aria-label="Tìm kiếm thành phố"
                title="Tìm kiếm thành phố"
                className="pointer-events-auto min-h-[38px] px-3.5 rounded-xl bg-[#0a1445]/34 hover:bg-[#111f66]/46 border border-indigo-300/22 hover:border-indigo-200/40 text-xs sm:text-sm font-semibold text-indigo-100 hover:text-white flex items-center gap-1.5 backdrop-blur-[7px] shadow-[0_6px_20px_rgba(2,5,21,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" style={{ color: theme.accentHex }} />
                <span>Tìm thành phố</span>
                <span className="font-clock text-[10px] opacity-65">[X]</span>
              </button>
            </div>

            {/* Borderless World Map scaled to ~9/10 with balanced margins on all 4 sides */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-visible py-1">
              <div
                ref={mapContainerRef}
                className="relative w-[90%] h-[90%] flex items-center justify-center overflow-visible"
              >
                <svg
                  viewBox="22 14 965 415"
                  className="w-full h-full select-none overflow-visible"
                  preserveAspectRatio="xMidYMid meet"
                >
                <defs>
                  <filter id="cityBeaconGlow" filterUnits="userSpaceOnUse" x="-40" y="-40" width="1080" height="525">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <radialGradient id="selectedCityAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={theme.primaryHex} stopOpacity="0.95" />
                    <stop offset="45%" stopColor={theme.accentHex} stopOpacity="0.4" />
                    <stop offset="100%" stopColor={theme.primaryHex} stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Open Continent Dot-Matrix */}
                {worldDots.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="2.15"
                    fill={theme.secondaryHex}
                    fillOpacity="0.35"
                  />
                ))}

                {/* Radar Crosshair Guides on Selected City */}
                <line
                  x1={selectedCoords.x}
                  y1="14"
                  x2={selectedCoords.x}
                  y2="429"
                  stroke={theme.accentHex}
                  strokeOpacity="0.22"
                  strokeDasharray="4 6"
                />
                <line
                  x1="22"
                  y1={selectedCoords.y}
                  x2="987"
                  y2={selectedCoords.y}
                  stroke={theme.accentHex}
                  strokeOpacity="0.22"
                  strokeDasharray="4 6"
                />

                {/* Brilliant Radial Halo for Selected City */}
                <circle cx={selectedCoords.x} cy={selectedCoords.y} r="32" fill="url(#selectedCityAura)" />

                {/* Interactive Glowing City Beacons */}
                {CATALOG_TIMEZONES.map((city) => {
                  const pos = projectToMap(city.lng, city.lat);
                  const isSelected = selectedMapCity.id === city.id;
                  const isAdded = cities.some((c) => c.timezone === city.timezone);
                  const dotColor = isSelected ? '#ffffff' : isAdded ? '#34d399' : theme.primaryHex;
                  const ringColor = isSelected ? theme.primaryHex : theme.accentHex;

                  return (
                    <g
                      key={city.id}
                      onClick={() => {
                        if (buttonSound) synthAudio.playUiTick();
                        setSelectedMapCity(city);
                      }}
                      onDoubleClick={() => handleAddCatalogCity(city)}
                      className="cursor-pointer"
                    >
                      <circle cx={pos.x} cy={pos.y} r="14" fill="transparent" />

                      {(isSelected || !isAdded) && (
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={isSelected ? 14 : 6.8}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth={isSelected ? 2.2 : 1.1}
                          strokeOpacity={isSelected ? 0.95 : 0.44}
                          className={isSelected ? 'animate-ping' : ''}
                          style={{ transformOrigin: `${pos.x}px ${pos.y}px` }}
                        />
                      )}

                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isSelected ? 6.8 : 3.7}
                        fill={dotColor}
                        stroke={ringColor}
                        strokeWidth={isSelected ? 2.5 : 1.2}
                        filter="url(#cityBeaconGlow)"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Matching Frosted-Glass Floating City Label Overlay */}
              {(() => {
                const vx = 22;
                const vy = 14;
                const vw = 965;
                const vh = 415;
                const scale = Math.min(mapSize.w / vw, mapSize.h / vh);
                const ox = (mapSize.w - vw * scale) / 2;
                const oy = (mapSize.h - vh * scale) / 2;
                const pinX = ox + (selectedCoords.x - vx) * scale;
                const pinY = oy + (selectedCoords.y - vy) * scale;
                const placeBelow = pinY < 66;
                const clampedX = Math.max(96, Math.min(mapSize.w - 96, pinX));

                return (
                  <div
                    className="pointer-events-none absolute z-10 px-3.5 py-1.5 rounded-xl bg-[#0a1445]/36 border backdrop-blur-[7px] shadow-[0_8px_24px_rgba(2,5,21,0.42),inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center gap-2 transition-all duration-200"
                    style={{
                      left: `${clampedX}px`,
                      top: `${placeBelow ? pinY + 18 : pinY - 16}px`,
                      transform: placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
                      borderColor: `${theme.primaryHex}66`,
                    }}
                  >
                    <span className="text-sm sm:text-base font-bold text-white whitespace-nowrap leading-none">
                      {selectedMapCity.name}
                    </span>
                    <span
                      className="font-clock text-xs sm:text-sm font-bold whitespace-nowrap leading-none"
                      style={{ color: theme.primaryHex }}
                    >
                      {selectedCityInfo.timeStr}
                    </span>
                  </div>
                );
              })()}
              </div>
            </div>

            {/* Compact Floating Add-City Action Pill */}
            <div className="w-full max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-[#0a1445]/34 border border-indigo-300/22 backdrop-blur-[7px] shadow-[0_8px_24px_rgba(2,5,21,0.38),inset_0_1px_0_rgba(255,255,255,0.08)] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${theme.primaryHex}22`,
                    border: `1px solid ${theme.primaryHex}66`,
                  }}
                >
                  <MapPin className="w-4 h-4" style={{ color: theme.primaryHex }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm sm:text-base font-bold text-white truncate">
                      {selectedMapCity.name}
                    </span>
                    <span className="text-xs text-indigo-200/75">· {selectedMapCity.country}</span>
                  </div>
                  <div className="text-xs text-indigo-200/80 flex items-center gap-2">
                    <span>{selectedCityInfo.offsetText}</span>
                    <span>·</span>
                    <span>{selectedCityInfo.dateLabel}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 ml-auto">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className="font-clock text-2xl sm:text-3xl font-extrabold text-white"
                    style={{ textShadow: `0 0 16px ${theme.primaryHex}99` }}
                  >
                    {selectedCityInfo.timeStr}
                  </span>
                  {selectedCityInfo.period && (
                    <span className="font-clock text-xs font-bold" style={{ color: theme.primaryHex }}>
                      {selectedCityInfo.period}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={selectedCityAdded}
                  onClick={() => handleAddCatalogCity(selectedMapCity)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:cursor-default backdrop-blur-[7px] ${
                    selectedCityAdded
                      ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                      : 'text-white active:scale-95'
                  }`}
                  style={
                    selectedCityAdded
                      ? undefined
                      : {
                          background: `linear-gradient(135deg, ${theme.primaryHex}58, ${theme.secondaryHex}48)`,
                          border: `1px solid ${theme.primaryHex}b5`,
                          boxShadow: `0 0 18px ${theme.primaryHex}3a, inset 0 1px 0 rgba(255,255,255,0.22)`,
                        }
                  }
                >
                  {selectedCityAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Đã thêm</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Thêm thành phố</span>
                      <span className="font-clock text-[10px] opacity-75">[A]</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {modalPortal ? createPortal(searchModalContent, modalPortal) : searchModalContent}
    </div>
  );
};
