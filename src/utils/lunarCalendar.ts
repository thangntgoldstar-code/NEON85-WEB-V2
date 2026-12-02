// Astronomical Vietnamese Lunar Calendar Converter (Ho Ngoc Duc algorithm, UTC+7)

const PI = Math.PI;

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
const CHI_MONTH_ORDER = ['Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu'];

const TIET_KHI = [
  'Xuân Phân',
  'Thanh Minh',
  'Cốc Vũ',
  'Lập Hạ',
  'Tiểu Mãn',
  'Mang Chủng',
  'Hạ Chí',
  'Tiểu Thử',
  'Đại Thử',
  'Lập Thu',
  'Xử Thử',
  'Bạch Lộ',
  'Thu Phân',
  'Hàn Lộ',
  'Sương Giáng',
  'Lập Đông',
  'Tiểu Tuyết',
  'Đại Tuyết',
  'Đông Chí',
  'Tiểu Hàn',
  'Đại Hàn',
  'Lập Xuân',
  'Vũ Thủy',
  'Kinh Trập',
];

export interface VietnameseLunarDate {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
  monthLength: 29 | 30;
  jd: number;
  canChiYear: string;
  canChiMonth: string;
  canChiDay: string;
  tietKhi: string;
  holidayLabel: string | null;
}

export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  }
  return jd;
}

function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 -= 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 -= 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 -= 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 += 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  const JdNew = Jd1 + C1 - deltat;
  return Math.floor(JdNew + 0.5 + timeZone / 24);
}

function getSunLongitudeDeg(jdn: number, timeZone: number): number {
  const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L *= dr;
  L -= PI * 2 * Math.floor(L / (PI * 2));
  return (L / PI) * 180;
}

function getSunLongitudeSector(dayNumber: number, timeZone: number): number {
  return Math.floor(getSunLongitudeDeg(dayNumber + 0.5, timeZone) / 30);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitudeSector(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

function getHolidayLabel(solarDay: number, solarMonth: number, lunarDay: number, lunarMonth: number, isLeap: boolean): string | null {
  if (!isLeap) {
    if (lunarMonth === 1 && lunarDay >= 1 && lunarDay <= 3) return 'Tết Nguyên Đán';
    if (lunarMonth === 1 && lunarDay === 15) return 'Rằm Tháng Giêng';
    if (lunarMonth === 3 && lunarDay === 10) return 'Giỗ Tổ Hùng Vương';
    if (lunarMonth === 4 && lunarDay === 15) return 'Lễ Phật Đản';
    if (lunarMonth === 5 && lunarDay === 5) return 'Tết Đoan Ngọ';
    if (lunarMonth === 7 && lunarDay === 15) return 'Lễ Vu Lan';
    if (lunarMonth === 8 && lunarDay === 15) return 'Tết Trung Thu';
    if (lunarMonth === 10 && lunarDay === 15) return 'Tết Hạ Nguyên';
    if (lunarMonth === 12 && lunarDay === 23) return 'Ông Công Ông Táo';
    if (lunarMonth === 12 && lunarDay >= 29) return 'Tất Niên';
  }

  if (solarMonth === 1 && solarDay === 1) return 'Tết Dương Lịch';
  if (solarMonth === 2 && solarDay === 14) return 'Lễ Tình Nhân';
  if (solarMonth === 3 && solarDay === 8) return 'Quốc Tế Phụ Nữ';
  if (solarMonth === 4 && solarDay === 30) return 'Ngày Giải Phóng Miền Nam';
  if (solarMonth === 5 && solarDay === 1) return 'Quốc Tế Lao Động';
  if (solarMonth === 6 && solarDay === 1) return 'Quốc Tế Thiếu Nhi';
  if (solarMonth === 9 && solarDay === 2) return 'Quốc Khánh Việt Nam';
  if (solarMonth === 10 && solarDay === 20) return 'Phụ Nữ Việt Nam';
  if (solarMonth === 11 && solarDay === 20) return 'Ngày Nhà Giáo Việt Nam';
  if (solarMonth === 12 && solarDay === 25) return 'Lễ Giáng Sinh';

  return null;
}

export function getVietnameseLunarDate(dd: number, mm: number, yy: number): VietnameseLunarDate {
  const timeZone = 7.0;
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  const nextMonthStart = getNewMoonDay(
    Math.floor((monthStart - 2415021.076998695) / 29.530588853 + 0.5) + 1,
    timeZone
  );
  const monthLength: 29 | 30 = nextMonthStart - monthStart >= 30 ? 30 : 29;

  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }

  const lunarDay = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let isLeap = false;
  let lunarMonth = diff + 11;

  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        isLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }

  const canChiYear = `${CAN[(lunarYear + 6) % 10]} ${CHI[(lunarYear + 8) % 12]}`;
  const canChiMonth = `${CAN[(lunarYear * 12 + lunarMonth + 3) % 10]} ${CHI_MONTH_ORDER[(lunarMonth - 1) % 12]}`;
  const canChiDay = `${CAN[(dayNumber + 9) % 10]} ${CHI[(dayNumber + 1) % 12]}`;

  const sunDeg = getSunLongitudeDeg(dayNumber + 0.5, timeZone);
  const tietKhiIdx = Math.floor(((sunDeg % 360) + 360) % 360 / 15) % 24;
  const tietKhi = TIET_KHI[tietKhiIdx];

  const holidayLabel = getHolidayLabel(dd, mm, lunarDay, lunarMonth, isLeap);

  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeap,
    monthLength,
    jd: dayNumber,
    canChiYear,
    canChiMonth,
    canChiDay,
    tietKhi,
    holidayLabel,
  };
}

export function getLunarMonthShortLabel(month: number): string {
  if (month === 1) return 'Giêng';
  if (month === 12) return 'Chạp';
  return String(month);
}
