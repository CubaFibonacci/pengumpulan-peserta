import { normalizeSearchText } from '../utils/format';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Kunci tanggal kalender WIB (YYYY-MM-DD) dari sebuah waktu.
 * WIB memiliki offset tetap UTC+7 tanpa daylight saving.
 *
 * @param {string | number | Date} value
 * @returns {string}
 */
export function getWibDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Sapaan berdasarkan jam WIB.
 * @param {Date} [now]
 * @returns {string}
 */
export function getGreetingId(now = new Date()) {
  const hour = new Date(now.getTime() + WIB_OFFSET_MS).getUTCHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/**
 * Tanggal panjang berbahasa Indonesia menurut WIB, mis. "Minggu, 20 Desember 2026".
 * @param {Date} [now]
 * @returns {string}
 */
export function formatLongDateWib(now = new Date()) {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  return `${WEEKDAYS_FULL[wib.getUTCDay()]}, ${wib.getUTCDate()} ${MONTHS_FULL[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

/**
 * Rentang tanggal ringkas, mis. "14–20 Des 2026".
 * @param {Date} startUtc tanggal kalender direpresentasikan sebagai UTC midnight
 * @param {Date} endUtc
 * @returns {string}
 */
function formatDateRange(startUtc, endUtc) {
  const startDay = startUtc.getUTCDate();
  const endDay = endUtc.getUTCDate();
  const startMonth = startUtc.getUTCMonth();
  const endMonth = endUtc.getUTCMonth();
  const startYear = startUtc.getUTCFullYear();
  const endYear = endUtc.getUTCFullYear();

  if (startYear !== endYear) {
    return `${startDay} ${MONTHS_SHORT[startMonth]} ${startYear} – ${endDay} ${MONTHS_SHORT[endMonth]} ${endYear}`;
  }

  if (startMonth !== endMonth) {
    return `${startDay} ${MONTHS_SHORT[startMonth]} – ${endDay} ${MONTHS_SHORT[endMonth]} ${endYear}`;
  }

  if (startDay === endDay) {
    return `${endDay} ${MONTHS_SHORT[endMonth]} ${endYear}`;
  }

  return `${startDay}–${endDay} ${MONTHS_SHORT[endMonth]} ${endYear}`;
}

/**
 * Menyusun deret jumlah karya per hari selama `days` hari terakhir (termasuk hari ini, WIB).
 *
 * @param {Array<object>} submissions karya yang sudah difilter (tanpa yang tersembunyi)
 * @param {Date} [now]
 * @param {number} [days]
 * @returns {{
 *   days: Array<{ key: string, weekday: string, dayNumber: number, monthShort: string, count: number, isToday: boolean, fullLabel: string }>,
 *   max: number,
 *   total: number,
 *   average: number,
 *   rangeLabel: string
 * }}
 */
export function buildDailySeries(submissions, now = new Date(), days = 7) {
  const safeDays = Math.max(1, Math.floor(days));
  const shiftedNow = new Date(now.getTime() + WIB_OFFSET_MS);
  const todayUtcMidnight = Date.UTC(
    shiftedNow.getUTCFullYear(),
    shiftedNow.getUTCMonth(),
    shiftedNow.getUTCDate(),
  );

  const counts = new Map();
  for (const item of submissions ?? []) {
    const key = getWibDateKey(item.createdAt);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const series = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dateUtc = new Date(todayUtcMidnight - offset * DAY_MS);
    const key = dateUtc.toISOString().slice(0, 10);
    const weekdayIndex = dateUtc.getUTCDay();
    series.push({
      key,
      weekday: WEEKDAYS_SHORT[weekdayIndex],
      dayNumber: dateUtc.getUTCDate(),
      monthShort: MONTHS_SHORT[dateUtc.getUTCMonth()],
      count: counts.get(key) ?? 0,
      isToday: offset === 0,
      fullLabel: `${WEEKDAYS_FULL[weekdayIndex]}, ${dateUtc.getUTCDate()} ${
        MONTHS_FULL[dateUtc.getUTCMonth()]
      } ${dateUtc.getUTCFullYear()}`,
    });
  }

  const max = series.reduce((highest, day) => Math.max(highest, day.count), 0);
  const total = series.reduce((sum, day) => sum + day.count, 0);
  const firstDate = new Date(todayUtcMidnight - (safeDays - 1) * DAY_MS);
  const lastDate = new Date(todayUtcMidnight);

  return {
    days: series,
    max,
    total,
    average: total / safeDays,
    rangeLabel: formatDateRange(firstDate, lastDate),
  };
}

/**
 * Statistik ringkas dashboard. Karya contoh yang disembunyikan tidak dihitung.
 *
 * @param {Array<object>} submissions seluruh karya (termasuk yang tersembunyi)
 */
export function computeAdminStats(submissions) {
  const all = Array.isArray(submissions) ? submissions : [];
  const visible = all.filter((item) => !item.isHidden);
  const participantWorks = visible.filter((item) => !item.isDemo).length;
  const demoActive = visible.filter((item) => item.isDemo).length;
  const hiddenDemos = all.filter((item) => item.isDemo && item.isHidden).length;

  const institutions = new Set(
    visible
      .map((item) => normalizeSearchText(String(item.institution ?? '').replace(/\s+/g, ' ')))
      .filter(Boolean),
  );
  const totalNames = visible.reduce((total, item) => total + (item.members?.length ?? 0), 0);

  return {
    visible,
    totalWorks: visible.length,
    participantWorks,
    demoActive,
    hiddenDemos,
    totalInstitutions: institutions.size,
    totalNames,
    averageNames: visible.length > 0 ? totalNames / visible.length : 0,
  };
}

/**
 * Peringkat institusi berdasarkan jumlah karya yang tampil.
 * Nama institusi digabung tanpa membedakan huruf besar/kecil & spasi.
 *
 * @param {Array<object>} submissions
 * @param {number} [limit]
 * @returns {{ items: Array<{ name: string, count: number, share: number }>, totalInstitutions: number, othersCount: number }}
 */
export function buildInstitutionRanking(submissions, limit = 5) {
  const visible = (submissions ?? []).filter((item) => !item.isHidden);
  const groups = new Map();

  for (const item of visible) {
    const rawName = String(item.institution ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const key = normalizeSearchText(rawName);
    if (!key) continue;

    if (!groups.has(key)) {
      groups.set(key, { count: 0, variants: new Map() });
    }

    const group = groups.get(key);
    group.count += 1;
    group.variants.set(rawName, (group.variants.get(rawName) ?? 0) + 1);
  }

  const ranked = [...groups.values()]
    .map((group) => {
      let name = '';
      let bestCount = 0;

      for (const [variant, count] of group.variants) {
        // Bila jumlah sama, pertahankan ejaan yang lebih dulu muncul.
        if (count > bestCount) {
          name = variant;
          bestCount = count;
        }
      }

      return { name, count: group.count };
    })
    .sort(
      (a, b) =>
        b.count - a.count || a.name.localeCompare(b.name, 'id-ID', { sensitivity: 'base' }),
    );

  const safeLimit = Math.max(0, Math.floor(limit));
  const items = ranked.slice(0, safeLimit).map((item) => ({
    ...item,
    share: visible.length > 0 ? Math.round((item.count / visible.length) * 100) : 0,
  }));

  return {
    items,
    totalInstitutions: ranked.length,
    othersCount: Math.max(0, ranked.length - items.length),
  };
}
