import axios from 'axios';
import { MOCK_COUNTRIES, MOCK_UNIVERSITIES } from '../data/mockData';

// Same-origin /api by default (works behind any reverse proxy / static host);
// override with VITE_API_URL for a split-origin deploy. Dev uses the Vite proxy.
const API = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

// ---- Sanctum bearer-token session (localStorage) ----
const TOKEN_KEY = 'devcompass_token';
const USER_KEY = 'devcompass_user';

export const getToken = () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const isAuthenticated = () => Boolean(getToken());
export const getStoredUser = () => {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
};
const setSession = (user, token) => {
    try {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch { /* storage unavailable */ }
};
export const clearSession = () => {
    try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    } catch { /* ignore */ }
};

API.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

API.interceptors.response.use(
    (res) => res,
    (error) => {
        // Expired/invalid token — drop the session gracefully
        if (error.response?.status === 401 && getToken()) {
            clearSession();
        }
        return Promise.reject(error);
    },
);

// ---- lightweight sessionStorage cache (5 min TTL, versioned key) ----
const CACHE_KEY = 'devcompass_api_v1';
const CACHE_TTL = 5 * 60 * 1000;

const readCache = (slot) => {
    try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const cache = JSON.parse(raw);
        if (!cache.t || Date.now() - cache.t > CACHE_TTL) return null;
        return cache.d?.[slot] ?? null;
    } catch {
        return null;
    }
};

const writeCache = (slot, value) => {
    try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        const cache = raw ? JSON.parse(raw) : { t: Date.now(), d: {} };
        cache.t = Date.now();
        cache.d = { ...(cache.d || {}), [slot]: value };
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
        // storage unavailable — skip caching
    }
};

// ---- public data ----

const isNum = (n) => n !== null && n !== '' && Number.isFinite(Number(n));

// ---- data provenance: 'live' | 'sample' | 'unknown' per feed ----
// Lets the UI badge sample/offline data instead of passing it off as live.
const dataSource = { rankings: 'unknown', universities: 'unknown' };
export const getDataSource = () => ({ ...dataSource });

// GET /api/landing — aggregate feed for the landing ambient layer.
// The countries table has no coordinates, so lat/lng are merged from the
// bundled geo dataset by name/abbreviation. Throws on malformed payloads so
// callers can fall back to the bundled sample set.
export const getLandingStats = async () => {
    const res = await API.get('/landing');
    const d = res.data || {};
    if (!Array.isArray(d.countries)) throw new Error('bad /api/landing payload');

    const countries = d.countries
        .filter((c) => c && isNum(c.salary) && isNum(c.cost))
        .map((c) => {
            const geo = MOCK_COUNTRIES.find(
                (m) => m.name === c.name || m.abbreviation === c.abbreviation,
            );
            return {
                name: String(c.name || ''),
                lat: geo?.lat ?? null,
                lng: geo?.lng ?? null,
                salary: Number(c.salary),
                cost: Number(c.cost),
                tuition: isNum(c.tuition) ? Number(c.tuition) : 0,
            };
        })
        .filter((c) => c.name && isNum(c.lat) && isNum(c.lng));

    return {
        countries,
        universities: Array.isArray(d.universities) ? d.universities : [],
        records: isNum(d.records) ? Number(d.records) : 0,
        savedTargets: isNum(d.savedTargets) ? Number(d.savedTargets) : 0,
        countryCount: isNum(d.countryCount) ? Number(d.countryCount) : 0,
    };
};

export const getDevCompassRankings = async () => {
    const cached = readCache('rankings');
    if (Array.isArray(cached)) {
        dataSource.rankings = 'live'; // cache is only written on API success
        return cached;
    }
    try {
        const response = await API.get('/rankings');
        const data = response.data?.data;
        // Live data only — mock rows are served exclusively by the catch
        // fallback below. A non-array payload is a malformed response.
        if (!Array.isArray(data)) throw new Error('bad /rankings payload');
        writeCache('rankings', data);
        dataSource.rankings = 'live';
        return data;
    } catch (error) {
        console.error("Error fetching DevCompass rankings:", error);
        dataSource.rankings = 'sample';
        return MOCK_COUNTRIES;
    }
};

export const getUniversities = async () => {
    const cached = readCache('universities');
    if (Array.isArray(cached)) {
        dataSource.universities = 'live';
        return cached;
    }
    try {
        const response = await API.get('/universities');
        const data = response.data.data || response.data;
        if (Array.isArray(data) && data.length) {
            writeCache('universities', data);
            dataSource.universities = 'live';
            return data;
        }
        dataSource.universities = 'sample';
        return MOCK_UNIVERSITIES;
    } catch {
        // No dedicated universities endpoint yet — fall back to mock data
        dataSource.universities = 'sample';
        return MOCK_UNIVERSITIES;
    }
};

// ---- auth ----

export const register = async ({ name, email, password, persona, calibration_prefs }) => {
    const res = await API.post('/auth/register', { name, email, password, persona, calibration_prefs });
    setSession(res.data.user, res.data.token);
    return res.data.user;
};

export const login = async ({ email, password }) => {
    const res = await API.post('/auth/login', { email, password });
    setSession(res.data.user, res.data.token);
    return res.data.user;
};

export const logout = async () => {
    try {
        await API.post('/auth/logout');
    } finally {
        clearSession();
    }
};

export const getMe = async () => {
    if (!isAuthenticated()) return null;
    try {
        const res = await API.get('/user');
        setSession(res.data.user);
        return res.data.user;
    } catch {
        return null;
    }
};

export const updatePreferences = async ({ persona, calibration_prefs }) => {
    const res = await API.patch('/user/preferences', { persona, calibration_prefs });
    setSession(res.data.user);
    return res.data.user;
};

// ---- admin (backend enforces auth:sanctum + is_admin; UI guard is cosmetic) ----

export const getAdminStats = async () => {
    const res = await API.get('/admin/stats');
    return res.data.data;
};

// ---- saved targets ----

export const getTargets = async () => {
    const res = await API.get('/targets');
    return res.data.data || [];
};

export const saveTarget = async ({ target_type, target_key, payload }) => {
    const res = await API.post('/targets', { target_type, target_key, payload });
    return res.data.data;
};

export const deleteTarget = async (id) => {
    await API.delete(`/targets/${id}`);
};

// ---- AI advisor ----

// POST /api/ai/parse-cv — multipart upload; backend returns the extracted
// profile plus `source` ('gemini' | 'fallback'). Throws on HTTP errors so the
// caller can surface validation/parse failures.
export const parseCv = async (file) => {
    const form = new FormData();
    form.append('file', file);
    const res = await API.post('/ai/parse-cv', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
};

const clientFallbackAnalysis = ({ country, persona, metrics = {}, university }) => {
    const num = (k) => (typeof metrics[k] === 'number' ? metrics[k] : null);
    let verdict = 'Balanced';
    let summary = `${country} is tracked by DevCompass. `;
    const highlights = [];
    let tradeoff = '';
    let next = '';

    if (persona === 'student') {
        const annual = (num('avg_tuition_usd') || 0) + (num('avg_student_rent_usd') || 0) * 12;
        verdict = annual <= 8000 ? 'Strong Match' : annual <= 20000 ? 'Balanced' : 'Watch Cost';
        summary += `Estimated all-in cost ≈ $${Math.round(annual).toLocaleString()}/yr.`;
        if (num('avg_tuition_usd') != null) highlights.push(`Tuition ≈ $${Math.round(num('avg_tuition_usd')).toLocaleString()}/yr`);
        if (num('avg_student_rent_usd') != null) highlights.push(`Rent ≈ $${Math.round(num('avg_student_rent_usd')).toLocaleString()}/mo`);
        tradeoff = 'Low-cost hubs often have fewer English-taught programs.';
        next = 'Verify scholarship deadlines before committing.';
    } else {
        const score = num('dev_purchasing_power_score');
        verdict = (score ?? 0) >= 70 ? 'Strong Match' : (score ?? 0) >= 45 ? 'Balanced' : 'Watch Cost';
        summary += score != null ? `DevCompass score ${score}/100.` : 'Sample data is still thin.';
        if (num('avg_salary_usd') != null) highlights.push(`Average salary ≈ $${Math.round(num('avg_salary_usd')).toLocaleString()}/yr`);
        if (num('cost_of_living_index') != null) highlights.push(`CoL index ${num('cost_of_living_index')}`);
        if (num('developer_count') != null) highlights.push(`${num('developer_count').toLocaleString()} verified developers`);
        tradeoff = 'Weigh salary against local rent and tax before relocating.';
        next = 'Model total compensation against your home baseline.';
    }

    if (university) {
        summary += ` University focus: ${university.name} (${university.tuition_usd != null ? '$' + Math.round(university.tuition_usd).toLocaleString() + '/yr' : 'tuition n/a'}).`;
        highlights.unshift(`${university.name}: $${Math.round(university.tuition_usd || 0).toLocaleString()}/yr tuition`);
    }

    return {
        summary,
        verdict,
        highlights: highlights.slice(0, 4),
        tradeoff,
        next_step: next,
        source: 'fallback',
        model: 'data-engine',
    };
};

// ---- deterministic offline matcher (mirrors AiController's fallback scoring) ----

const REGION_BY_CODE = (() => {
    const EUROPE = new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','CH','NO','IS','UA','GB','TR']);
    const NA = new Set(['US','CA','MX']);
    const APAC = new Set(['JP','KR','CN','IN','SG','AU','NZ','TH','VN','MY','PH','ID']);
    return (code) => (EUROPE.has(code) ? 'Europe' : NA.has(code) ? 'North America' : APAC.has(code) ? 'Asia-Pacific' : 'Other');
})();

const SALARY_BANDS = {
    '$40k–$70k': [40000, 70000],
    '$70k–$110k': [70000, 110000],
    '$110k–$160k': [110000, 160000],
    '$160k+': [160000, Infinity],
};

const offlineRecommendations = (persona, preferences = {}) => {
    const prefs = preferences || {};
    const matches = [];

    if (persona === 'student') {
        const budget = Number(prefs.budgetMax ?? prefs.maxTuition ?? Infinity);
        const lang = prefs.language || (prefs.langPref === 'English only' ? 'en' : prefs.langPref === 'French' ? 'fr' : 'all');
        const climate = prefs.climate || prefs.region || 'Anywhere';
        const need = prefs.scholarshipNeed || 'Not needed';

        MOCK_UNIVERSITIES.forEach((u) => {
            const annual = (u.tuition_usd || 0) + (u.rent_usd || 0) * 12;
            let score = 78;
            const reasons = [];
            if (annual <= budget) { score += 14; reasons.push('within budget'); }
            else { score -= Math.min(45, Math.round(((annual - budget) / Math.max(1, budget === Infinity ? 1 : budget)) * 40)); reasons.push('over budget'); }
            if (lang === 'en' && u.language !== 'en') { score -= 30; reasons.push('not English-taught'); }
            if (lang === 'fr' && u.language !== 'fr') { score -= 30; reasons.push('not French-taught'); }
            if (need === 'Required' && !u.scholarship) { score -= 55; reasons.push('no scholarships'); }
            const region = REGION_BY_CODE(u.countryCode);
            if (climate !== 'Anywhere' && region !== climate) { score -= 18; reasons.push('outside preferred region'); }
            if (u.scholarship) reasons.push('scholarships available');
            reasons.push(`$${Math.round(annual).toLocaleString('en-US')}/yr all-in`);
            matches.push({
                id: u.id, name: u.name, country: u.country,
                match_score: Math.max(40, Math.min(98, Math.round(score))),
                reason: reasons.slice(0, 3).join(' · '),
                website_url: u.website_url || null,
            });
        });
        matches.sort((a, b) => b.match_score - a.match_score);
        return {
            headline: 'Top university matches (offline dataset)',
            matches: matches.slice(0, 3),
            source: 'fallback',
            model: 'dataset',
        };
    }

    // developer
    const band = SALARY_BANDS[prefs.salaryTarget] || [0, Infinity];
    const region = prefs.region || prefs.climate || 'Anywhere';
    MOCK_COUNTRIES.forEach((c) => {
        const salary = c.avg_salary_usd || 0;
        let score = c.dev_purchasing_power_score || 50;
        const reasons = [];
        if (salary >= band[0] && salary <= band[1]) { score += 10; reasons.push('salary in target band'); }
        else if (salary >= band[0]) { score += 5; reasons.push('salary above target floor'); }
        else { score -= 10; reasons.push('below target salary'); }
        const cRegion = REGION_BY_CODE(c.abbreviation);
        if (region !== 'Anywhere' && cRegion !== region) { score -= 12; reasons.push('outside preferred region'); }
        reasons.push(`$${Math.round(salary).toLocaleString('en-US')} avg · CoL ${c.cost_of_living_index}`);
        matches.push({
            id: String(c.id), name: c.name, country: c.name,
            match_score: Math.max(40, Math.min(98, Math.round(score))),
            reason: reasons.slice(0, 3).join(' · '),
            website_url: null,
        });
    });
    matches.sort((a, b) => b.match_score - a.match_score);
    return {
        headline: 'Top country matches (offline dataset)',
        matches: matches.slice(0, 3),
        source: 'fallback',
        model: 'dataset',
    };
};

export const getAiRecommendations = async ({ persona, preferences }) => {
    try {
        const res = await API.post('/ai/recommend', { persona, preferences });
        return res.data;
    } catch {
        return offlineRecommendations(persona, preferences);
    }
};

export const analyzeWithAI = async ({ country, persona, metrics, calibration_prefs, university }) => {
    const payload = { country, persona, metrics, calibration_prefs, university };
    try {
        const res = await API.post('/ai/analyze', payload);
        return res.data;
    } catch {
        // Laravel offline — degrade to the same data-backed analysis client-side
        return clientFallbackAnalysis(payload);
    }
};

// ---- localStorage → backend sync (run once after login/register) ----

export const syncLocalStateToBackend = async () => {
    if (!isAuthenticated()) return;
    try {
        // 1) preferences — never push persona here: the account role is
        // authoritative and must not be overwritten by stale localStorage.
        const prefsRaw = localStorage.getItem('devcompass_prefs');
        if (prefsRaw) {
            await updatePreferences({ calibration_prefs: JSON.parse(prefsRaw) });
        }
        // 2) saved targets
        const targetsRaw = localStorage.getItem('devcompass_saved_targets');
        if (targetsRaw) {
            const list = JSON.parse(targetsRaw);
            await Promise.allSettled(
                (Array.isArray(list) ? list : []).map((t) =>
                    saveTarget({
                        target_type: t.target_type || 'university',
                        target_key: String(t.id ?? t.target_key ?? t.name),
                        payload: t,
                    })
                )
            );
        }
    } catch {
        // backend unreachable — localStorage remains the source of truth
    }
};
