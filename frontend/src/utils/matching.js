// Applies the smart-calibration preferences to countries and universities.
// Preferences shape (stored in localStorage under 'devcompass_prefs'):
// {
//   path: 'developer' | 'student',
//   minScore: 0 | 60 | 80,              // developer: min purchasing power score
//   colPreference: 'savings' | 'salary',// developer: low CoL vs top nominal salary
//   maxTuition: 2000 | 10000 | 25000 | Infinity, // student: annual tuition cap
//   language: 'all' | 'en' | 'fr' | 'de' | 'ja',
//   calibratedAt: number
// }

export const DEFAULT_PREFS = {
  path: 'developer',
  minScore: 0,
  colPreference: 'savings',
  maxTuition: Infinity,
  language: 'all',
};

export const TUITION_OPTIONS = [
  { value: 2000, label: '< $2,000 / Free' },
  { value: 10000, label: '< $10,000' },
  { value: 25000, label: '< $25,000' },
  { value: Infinity, label: 'No Limit' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'all', label: 'All Languages' },
  { value: 'en', label: 'English-taught' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'ja', label: 'Japanese' },
];

const studentCost = (c) => (c.avg_tuition_usd || 0) + (c.avg_student_rent_usd || 0) * 12;

const PERSONAS = new Set(['developer', 'student']);
const LANGS = new Set(['all', 'en', 'fr', 'de', 'ja']);
const COL_PREFS = new Set(['savings', 'salary']);

// Schema guard for persisted calibration prefs — localStorage is user-writable,
// so never trust the parsed shape blindly. Enum fields are allow-listed,
// budgets must be finite non-negative numbers, everything else must be a
// short string or finite number (calibration chips like vibe/stack/region).
function sanitizePrefs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = { ...DEFAULT_PREFS };
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'path') { if (PERSONAS.has(v)) p.path = v; continue; }
    if (k === 'language') { if (LANGS.has(v)) p.language = v; continue; }
    if (k === 'colPreference') { if (COL_PREFS.has(v)) p.colPreference = v; continue; }
    if (k === 'minScore') { if ([0, 60, 80].includes(v)) p.minScore = v; continue; }
    if (k === 'maxTuition' || k === 'budgetMax') {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) p[k] = v;
      continue;
    }
    if (k === 'calibratedAt') { if (Number.isFinite(v)) p.calibratedAt = v; continue; }
    if (typeof v === 'string' && v.length <= 120) p[k] = v;
    else if (typeof v === 'number' && Number.isFinite(v)) p[k] = v;
  }
  return p;
}

export function loadPreferences() {
  try {
    const raw = localStorage.getItem('devcompass_prefs');
    if (!raw) return null;
    return sanitizePrefs(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePreferences(prefs) {
  try {
    localStorage.setItem('devcompass_prefs', JSON.stringify({ ...prefs, calibratedAt: Date.now() }));
  } catch {
    // storage unavailable — preferences simply won't persist
  }
}

export function clearPreferences() {
  try {
    localStorage.removeItem('devcompass_prefs');
  } catch {
    // ignore
  }
}

/**
 * Filters + ranks countries and universities for the active persona & prefs.
 * Returns { countries, universities } — both sorted best-first.
 */
export function applyPreferences(rankings = [], universities = [], prefs, persona) {
  const effective = { ...DEFAULT_PREFS, ...(prefs || {}) };
  const path = (prefs && prefs.path) || persona || effective.path || 'developer';

  // Defensive: callers may pass non-array payloads (bad cache, malformed API
  // shape) — never let a spread crash the render path.
  let countries = Array.isArray(rankings) ? [...rankings] : [];
  let unis = Array.isArray(universities) ? [...universities] : [];

  if (path === 'developer') {
    countries = countries.filter((c) => (c.dev_purchasing_power_score || 0) >= (effective.minScore || 0));
    if (effective.colPreference === 'salary') {
      countries.sort((a, b) => (b.avg_salary_usd || 0) - (a.avg_salary_usd || 0));
    } else {
      // Low CoL / High Savings: affordability first, score as tiebreaker
      countries.sort((a, b) =>
        (a.cost_of_living_index || 999) - (b.cost_of_living_index || 999) ||
        (b.dev_purchasing_power_score || 0) - (a.dev_purchasing_power_score || 0));
    }
  } else {
    const cap = effective.maxTuition ?? Infinity;
    countries = countries.filter((c) => (c.avg_tuition_usd ?? Infinity) <= cap);
    countries.sort((a, b) => studentCost(a) - studentCost(b));

    unis = unis.filter((u) => (u.tuition_usd ?? Infinity) <= cap);
    if (effective.language && effective.language !== 'all') {
      unis = unis.filter((u) => u.language === effective.language);
    }
    unis.sort((a, b) => studentCost({ avg_tuition_usd: a.tuition_usd, avg_student_rent_usd: a.rent_usd })
      - studentCost({ avg_tuition_usd: b.tuition_usd, avg_student_rent_usd: b.rent_usd }));
  }

  return { countries, universities: unis };
}

/** #1 matched hub used for the "fly to" camera move after calibration. */
export function topMatch(countries, universities, prefs, persona) {
  const path = prefs?.path || persona || 'developer';
  if (path === 'student' && universities.length) {
    const u = universities[0];
    return { lat: u.lat, lng: u.lng, altitude: 1.8, label: u.name };
  }
  const c = countries[0];
  return c ? { lat: c.lat, lng: c.lng, altitude: 2.2, label: c.name } : null;
}
