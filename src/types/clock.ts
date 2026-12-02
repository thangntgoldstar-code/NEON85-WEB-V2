export type AppMode = 'clock' | 'calendar' | 'stopwatch' | 'timer' | 'alarms' | 'world';

export type X55Button =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'L1'
  | 'L2'
  | 'R1'
  | 'R2'
  | 'SELECT'
  | 'START';

export type ClockStyle =
  | 'digital'
  | 'segment'
  | 'flip'
  | 'analog'
  | 'matrix'
  | 'radar'
  | 'glassDual'
  | 'glassCrystal'
  | 'fallingBars'
  | 'minimal';

export type BackdropStyle =
  | 'grid'
  | 'warp'
  | 'wave'
  | 'rain'
  | 'aurora'
  | 'fluid'
  | 'ribbon'
  | 'bubbles'
  | 'matrix'
  | 'highway'
  | 'tunnel'
  | 'fireflies'
  | 'prism'
  | 'void';

export type NeonPalette =
  | 'outrun'
  | 'cyberblue'
  | 'sunset'
  | 'emerald'
  | 'ultraviolet'
  | 'crimson'
  | 'amber'
  | 'ice'
  | 'sakura'
  | 'cobalt'
  | 'gold'
  | 'mint'
  | 'prism'
  | 'spectrum'
  | 'coralwave'
  | 'tropical'
  | 'auroraBright'
  | 'rubyviolet';

export type AlarmSoundId = 'outrun' | 'laser' | 'midnight' | 'crystal' | 'quartz';

export interface AlarmSoundOption {
  id: AlarmSoundId;
  name: string;
  description: string;
}

export const ALARM_SOUND_OPTIONS: AlarmSoundOption[] = [
  {
    id: 'outrun',
    name: 'Outrun Arpeggio',
    description: 'Hợp âm synth sóng đôi thập niên 80 ấm áp',
  },
  {
    id: 'laser',
    name: 'Arcade Pulse',
    description: 'Nhịp điện tử cổ điển rộn ràng',
  },
  {
    id: 'midnight',
    name: 'Midnight Pad',
    description: 'Âm thanh trầm lắng ngân vang dịu nhẹ',
  },
  {
    id: 'crystal',
    name: 'Crystal DX Bell',
    description: 'Tiếng chuông FM trong trẻo sắc nét',
  },
  {
    id: 'quartz',
    name: 'Quartz Retro Beep',
    description: 'Tiếng bíp đồng hồ điện tử hoài cổ',
  },
];

export const CLOCK_STYLE_OPTIONS: Array<{ id: ClockStyle; label: string; shortLabel: string }> = [
  { id: 'digital', label: 'Số Neon 80s', shortLabel: 'Số Neon' },
  { id: 'segment', label: 'Thanh Tinh Thể LCD', shortLabel: 'Thanh LCD' },
  { id: 'flip', label: 'Lịch Lật Cơ Khí', shortLabel: 'Lật Lịch' },
  { id: 'analog', label: 'Đồng Hồ Kim Retro', shortLabel: 'Kim Retro' },
  { id: 'matrix', label: 'LED Ma Trận Arcade', shortLabel: 'Ma Trận' },
  { id: 'radar', label: 'Vòng Quỹ Đạo Cyber', shortLabel: 'Quỹ Đạo' },
  { id: 'glassDual', label: 'Kính Mờ Song Hành', shortLabel: 'Kính Đôi' },
  { id: 'glassCrystal', label: 'Thủy Tinh Trong Suốt', shortLabel: 'Thủy Tinh' },
  { id: 'fallingBars', label: 'Thanh Sáng Rơi', shortLabel: 'Thanh Rơi' },
  { id: 'minimal', label: 'Tối Giản Khổng Lồ', shortLabel: 'Tối Giản' },
];

export const BACKDROP_STYLE_OPTIONS: Array<{ id: BackdropStyle; label: string; desc: string }> = [
  { id: 'grid', label: 'Lưới 3D Outrun', desc: 'Mặt trời 80s, núi & lưới phản quang' },
  { id: 'warp', label: 'Du Hành Vũ Trụ', desc: 'Các vệt sao tốc độ ánh sáng' },
  { id: 'wave', label: 'Sóng Âm Synthwave', desc: 'Sóng dao động điện tử phát sáng' },
  { id: 'rain', label: 'Mưa Neon Đêm', desc: 'Đô thị đêm & vệt sáng phản chiếu' },
  { id: 'aurora', label: 'Cực Quang Neon', desc: 'Cực quang dịu êm & mặt nước gợn sóng' },
  { id: 'fluid', label: 'Sắc Màu Hòa Quyện', desc: 'Mảng màu rực rỡ di chuyển & biến chuyển liên tục' },
  { id: 'ribbon', label: 'Dải Sóng Lưới', desc: 'Đường cong lượn sóng đa sắc chuyển động mượt mà' },
  { id: 'bubbles', label: 'Bong Bóng Sắc Màu', desc: 'Bong bóng to nhỏ rực rỡ trôi nhẹ hòa quyện' },
  { id: 'matrix', label: 'Dòng Chảy Ma Trận', desc: 'Mưa ký tự số cyber rơi rực rỡ' },
  { id: 'highway', label: 'Cao Tốc Neon 80s', desc: 'Đường cao tốc, đèn đường & cây bên lộ' },
  { id: 'tunnel', label: 'Đường Hầm Hồi Ức', desc: 'Đường hầm không gian 3D phát sáng' },
  { id: 'fireflies', label: 'Đêm Đom Đóm', desc: 'Rừng đêm tĩnh lặng & đom đóm lập lòe dịu nhẹ' },
  { id: 'prism', label: 'Khúc Xạ Pha Lê', desc: 'Tia sáng lăng kính & tinh thể nổi lấp lánh' },
  { id: 'void', label: 'Xanh Thẳm Tĩnh Lặng', desc: 'Ánh sáng chuyển động cực nhẹ, tiết kiệm pin' },
];

export interface AlarmItem {
  id: string;
  time: string; // HH:mm (24h internal format)
  label: string;
  enabled: boolean;
  days: number[]; // 0 = CN, 1 = T2 ... 6 = T7; empty = once
  sound: AlarmSoundId;
}

export interface WorldCity {
  id: string;
  name: string;
  country: string;
  timezone: string;
}

export interface WeatherLocation {
  name: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface WeatherForecastDay {
  date: string; // YYYY-MM-DD
  weatherCode: number;
  tempMax: number;
  tempMin: number;
}

export interface WeatherData {
  locationName: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
  updatedAt: number;
  daily: WeatherForecastDay[];
}

export interface BatteryStatusInfo {
  level: number; // 0 - 100
  charging: boolean;
  supported: boolean;
}

export type HudVisibilityMode = 'always' | 'auto' | 'hidden';

export interface ClockSettings {
  clockStyle: ClockStyle;
  backdropStyle: BackdropStyle;
  autoBackdrop: boolean;
  is24Hour: boolean;
  showSeconds: boolean;
  ecoMode: boolean;
  palette: NeonPalette;
  autoPalette: boolean;
  scanlines: boolean;
  x55Frame: boolean;
  hudMode: HudVisibilityMode;
  ambientHudHidden: boolean;
  buttonSound: boolean;
  xboxLayout?: boolean;
}

export interface PaletteTheme {
  id: NeonPalette;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  gridColor: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  glowShadow: string;
}

export const PALETTE_THEMES: Record<NeonPalette, PaletteTheme> = {
  outrun: {
    id: 'outrun',
    name: 'Neon Tím Hồng',
    primaryHex: '#f472b6',
    secondaryHex: '#c084fc',
    accentHex: '#38bdf8',
    gridColor: 'rgba(232, 121, 249, 0.36)',
    skyTop: '#03071c',
    skyMid: '#070f36',
    skyHorizon: '#2a0f4a',
    glowShadow: '0 0 18px rgba(244, 114, 182, 0.75), 0 0 42px rgba(192, 132, 252, 0.45)',
  },
  cyberblue: {
    id: 'cyberblue',
    name: 'Xanh Lam Điện Tử',
    primaryHex: '#38bdf8',
    secondaryHex: '#e879f9',
    accentHex: '#818cf8',
    gridColor: 'rgba(56, 189, 248, 0.34)',
    skyTop: '#020617',
    skyMid: '#071338',
    skyHorizon: '#161b54',
    glowShadow: '0 0 18px rgba(56, 189, 248, 0.78), 0 0 42px rgba(232, 121, 249, 0.38)',
  },
  sunset: {
    id: 'sunset',
    name: 'Hoàng Hôn 1985',
    primaryHex: '#fb7185',
    secondaryHex: '#f0abfc',
    accentHex: '#fbbf24',
    gridColor: 'rgba(251, 113, 133, 0.35)',
    skyTop: '#04081d',
    skyMid: '#0c123d',
    skyHorizon: '#3b0e42',
    glowShadow: '0 0 18px rgba(251, 113, 133, 0.78), 0 0 42px rgba(217, 70, 239, 0.42)',
  },
  emerald: {
    id: 'emerald',
    name: 'Lục Bảo Cyber',
    primaryHex: '#34d399',
    secondaryHex: '#22d3ee',
    accentHex: '#a78bfa',
    gridColor: 'rgba(52, 211, 153, 0.32)',
    skyTop: '#020817',
    skyMid: '#061830',
    skyHorizon: '#0a2e3d',
    glowShadow: '0 0 18px rgba(52, 211, 153, 0.75), 0 0 42px rgba(34, 211, 238, 0.4)',
  },
  ultraviolet: {
    id: 'ultraviolet',
    name: 'Tím Cực Quang',
    primaryHex: '#a855f7',
    secondaryHex: '#f0abfc',
    accentHex: '#60a5fa',
    gridColor: 'rgba(168, 85, 247, 0.36)',
    skyTop: '#03061a',
    skyMid: '#0b0e3b',
    skyHorizon: '#2b0d59',
    glowShadow: '0 0 18px rgba(168, 85, 247, 0.78), 0 0 42px rgba(240, 171, 252, 0.42)',
  },
  crimson: {
    id: 'crimson',
    name: 'Hồng Ngọc Arcade',
    primaryHex: '#fb7185',
    secondaryHex: '#60a5fa',
    accentHex: '#38bdf8',
    gridColor: 'rgba(244, 63, 94, 0.34)',
    skyTop: '#030719',
    skyMid: '#0a1033',
    skyHorizon: '#3b0b2d',
    glowShadow: '0 0 18px rgba(251, 113, 133, 0.78), 0 0 42px rgba(96, 165, 250, 0.4)',
  },
  amber: {
    id: 'amber',
    name: 'Vàng Hổ Phách',
    primaryHex: '#fbbf24',
    secondaryHex: '#f97316',
    accentHex: '#fde047',
    gridColor: 'rgba(251, 191, 36, 0.34)',
    skyTop: '#050817',
    skyMid: '#121536',
    skyHorizon: '#3a1b19',
    glowShadow: '0 0 18px rgba(251, 191, 36, 0.75), 0 0 42px rgba(249, 115, 22, 0.4)',
  },
  ice: {
    id: 'ice',
    name: 'Băng Giá Bắc Cực',
    primaryHex: '#67e8f9',
    secondaryHex: '#93c5fd',
    accentHex: '#e0f2fe',
    gridColor: 'rgba(103, 232, 249, 0.32)',
    skyTop: '#02091c',
    skyMid: '#071b3d',
    skyHorizon: '#10345c',
    glowShadow: '0 0 18px rgba(103, 232, 249, 0.78), 0 0 42px rgba(147, 197, 253, 0.42)',
  },
  sakura: {
    id: 'sakura',
    name: 'Anh Đào Đêm',
    primaryHex: '#f9a8d4',
    secondaryHex: '#fb7185',
    accentHex: '#fde68a',
    gridColor: 'rgba(249, 168, 212, 0.34)',
    skyTop: '#05071b',
    skyMid: '#13113b',
    skyHorizon: '#3d1545',
    glowShadow: '0 0 18px rgba(249, 168, 212, 0.78), 0 0 42px rgba(251, 113, 133, 0.4)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt Biển Sâu',
    primaryHex: '#60a5fa',
    secondaryHex: '#34d399',
    accentHex: '#a5b4fc',
    gridColor: 'rgba(96, 165, 250, 0.34)',
    skyTop: '#02071a',
    skyMid: '#06153c',
    skyHorizon: '#0e295e',
    glowShadow: '0 0 18px rgba(96, 165, 250, 0.78), 0 0 42px rgba(52, 211, 153, 0.38)',
  },
  gold: {
    id: 'gold',
    name: 'Hoàng Kim Neon',
    primaryHex: '#facc15',
    secondaryHex: '#fb7185',
    accentHex: '#38bdf8',
    gridColor: 'rgba(250, 204, 21, 0.32)',
    skyTop: '#04071a',
    skyMid: '#0e133b',
    skyHorizon: '#351c3d',
    glowShadow: '0 0 18px rgba(250, 204, 21, 0.75), 0 0 42px rgba(251, 113, 133, 0.38)',
  },
  mint: {
    id: 'mint',
    name: 'Bạc Hà Tĩnh Lặng',
    primaryHex: '#2dd4bf',
    secondaryHex: '#818cf8',
    accentHex: '#67e8f9',
    gridColor: 'rgba(45, 212, 191, 0.34)',
    skyTop: '#02081a',
    skyMid: '#061736',
    skyHorizon: '#0b2f45',
    glowShadow: '0 0 18px rgba(45, 212, 191, 0.75), 0 0 42px rgba(129, 140, 248, 0.4)',
  },
  prism: {
    id: 'prism',
    name: 'Lăng Kính Rực Rỡ',
    primaryHex: '#ff7a2f',
    secondaryHex: '#ec4899',
    accentHex: '#3b82f6',
    gridColor: 'rgba(255, 122, 47, 0.38)',
    skyTop: '#160c3b',
    skyMid: '#431561',
    skyHorizon: '#b53726',
    glowShadow: '0 0 20px rgba(255, 122, 47, 0.78), 0 0 44px rgba(236, 72, 153, 0.45)',
  },
  spectrum: {
    id: 'spectrum',
    name: 'Lam Ngọc Đa Sắc',
    primaryHex: '#38bdf8',
    secondaryHex: '#a855f7',
    accentHex: '#fb7185',
    gridColor: 'rgba(56, 189, 248, 0.36)',
    skyTop: '#06143b',
    skyMid: '#132a6e',
    skyHorizon: '#311b6e',
    glowShadow: '0 0 20px rgba(56, 189, 248, 0.8), 0 0 44px rgba(168, 85, 247, 0.44)',
  },
  coralwave: {
    id: 'coralwave',
    name: 'Cam Đào Rực Sáng',
    primaryHex: '#fb923c',
    secondaryHex: '#f43f5e',
    accentHex: '#fde047',
    gridColor: 'rgba(251, 146, 60, 0.38)',
    skyTop: '#1f0b2e',
    skyMid: '#521438',
    skyHorizon: '#9c3621',
    glowShadow: '0 0 20px rgba(251, 146, 60, 0.78), 0 0 44px rgba(244, 63, 94, 0.45)',
  },
  tropical: {
    id: 'tropical',
    name: 'Nhiệt Đới Tươi Sáng',
    primaryHex: '#22d3ee',
    secondaryHex: '#34d399',
    accentHex: '#6366f1',
    gridColor: 'rgba(34, 211, 238, 0.36)',
    skyTop: '#051f33',
    skyMid: '#0b3854',
    skyHorizon: '#1d4ed8',
    glowShadow: '0 0 20px rgba(34, 211, 238, 0.78), 0 0 44px rgba(52, 211, 153, 0.42)',
  },
  auroraBright: {
    id: 'auroraBright',
    name: 'Cực Quang Rực Cháy',
    primaryHex: '#4ade80',
    secondaryHex: '#2dd4bf',
    accentHex: '#e879f9',
    gridColor: 'rgba(74, 222, 128, 0.36)',
    skyTop: '#071b30',
    skyMid: '#0c3547',
    skyHorizon: '#431a66',
    glowShadow: '0 0 20px rgba(74, 222, 128, 0.76), 0 0 44px rgba(232, 121, 249, 0.42)',
  },
  rubyviolet: {
    id: 'rubyviolet',
    name: 'Ruby Lam Tím',
    primaryHex: '#fb7185',
    secondaryHex: '#a855f7',
    accentHex: '#38bdf8',
    gridColor: 'rgba(251, 113, 133, 0.36)',
    skyTop: '#15082e',
    skyMid: '#2d1259',
    skyHorizon: '#701a4e',
    glowShadow: '0 0 20px rgba(251, 113, 133, 0.78), 0 0 44px rgba(56, 189, 248, 0.44)',
  },
};

export interface X55HostBridge {
  isHandheld: boolean;
  quit: () => void;
  getBattery: () => Promise<BatteryStatusInfo | null>;
  loadStore: () => Record<string, string> | null;
  saveStoreKey: (key: string, value: string) => void;
}

declare global {
  interface Window {
    x55Host?: X55HostBridge;
  }
}

