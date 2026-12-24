import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Globe2, Menu, Sparkles, X } from 'lucide-react';

// Lazy-load the WebGL globe so three.js stays out of the initial bundle path
const DottedGlobe = lazy(() => import('../components/DottedGlobe'));
import CalibrationModal from '../components/CalibrationModal';
import AiMatches from '../components/AiMatches';
import { getDevCompassRankings, getUniversities, getAiRecommendations, getLandingStats, isAuthenticated, updatePreferences } from '../services/api';
import { applyPreferences, loadPreferences, topMatch } from '../utils/matching';
import { fmtNum, fmtTuition } from '../utils/format';
import ThemeToggle from '../components/ThemeToggle';
import { mountArrivalGlobe } from '../globe/arrivalGlobe';

// Bundled sample set — only used when /api/landing is unreachable.
const SAMPLE_COUNTRIES = [
  { name: 'Germany', lat: 52.5, lng: 13.4, salary: 68, cost: 72, tuition: 1 },
  { name: 'Ukraine', lat: 50.4, lng: 30.5, salary: 34, cost: 31, tuition: 3 },
  { name: 'Portugal', lat: 38.7, lng: -9.1, salary: 41, cost: 55, tuition: 3 },
  { name: 'Canada', lat: 45.4, lng: -75.7, salary: 78, cost: 82, tuition: 14 },
  { name: 'Japan', lat: 35.7, lng: 139.7, salary: 55, cost: 70, tuition: 5 },
  { name: 'UAE', lat: 25.2, lng: 55.3, salary: 72, cost: 65, tuition: 12 },
  { name: 'Poland', lat: 52.2, lng: 21.0, salary: 40, cost: 42, tuition: 2 },
];

const isNum = (n) => n !== null && n !== '' && Number.isFinite(Number(n));

export default function Landing() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const arrivalRef = useRef(null);
  const globeApi = useRef(null);
  const globeComp = useRef(null); // DottedGlobe imperative handle (focusUniversity/flyTo)
  const [globeReady, setGlobeReady] = useState(0); // bumps when a DottedGlobe instance attaches
  const [aiMatches, setAiMatches] = useState(null); // { loading, result }
  const [rankings, setRankings] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [persona, setPersona] = useState('developer');
  const [prefs, setPrefs] = useState(() => loadPreferences());
  const [calOpen, setCalOpen] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingFocus, setPendingFocus] = useState(null);

  // Arrival globe / preview state
  const [sliderVal, setSliderVal] = useState(60);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [liveStatus, setLiveStatus] = useState({ live: false, records: 0, savedTargets: 0, countryCount: 0 });
  const [landingCountries, setLandingCountries] = useState(SAMPLE_COUNTRIES);
  const [arrivalOverlay, setArrivalOverlay] = useState(false);
  const [copiedApi, setCopiedApi] = useState(false);

  // Scroll-spy: highlight the primary nav link for the section in view.
  const [activeSection, setActiveSection] = useState('');
  useEffect(() => {
    const ids = ['persona', 'map', 'methodology', 'pipeline'];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      });
    }, { rootMargin: '-38% 0px -55% 0px' });
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  const sectionLinkProps = (id) => ({
    href: `#${id}`,
    className: activeSection === id ? 'active' : undefined,
    'aria-current': activeSection === id ? 'page' : undefined,
  });

  // One-time intro video — skipped for reduced-motion users and anyone who
  // already saw it this browser session (sessionStorage 'dc_intro_seen').
  const INTRO_SPLIT_AT = 5200;
  const INTRO_SPLIT_MS = 950;
  const [introPhase, setIntroPhase] = useState(() => {
    if (typeof window === 'undefined') return 'done';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'done';
    try { if (sessionStorage.getItem('dc_intro_seen') === '1') return 'done'; } catch { /* storage unavailable */ }
    return 'pending';
  });
  const [introReveal, setIntroReveal] = useState(false);
  const introVideo = useRef(null);
  const introTimers = useRef([]);
  const introActive = introPhase !== 'done';

  const clearIntroTimers = () => {
    introTimers.current.forEach(clearTimeout);
    introTimers.current = [];
  };

  const introRevealRef = useRef(false);

  const finishIntro = () => {
    clearIntroTimers();
    introRevealRef.current = false;
    try { sessionStorage.setItem('dc_intro_seen', '1'); } catch { /* storage unavailable */ }
    setIntroReveal(false);
    setIntroPhase('done');
    document.querySelectorAll('.landing-shell > main, .landing-shell > footer, .landing-shell > nav')
      .forEach((el) => el.classList.remove('dc-intro-reveal'));
  };

  const beginIntroReveal = () => {
    if (introRevealRef.current) return;
    introRevealRef.current = true;
    try { introVideo.current?.pause(); } catch { /* not mounted */ }
    document.querySelectorAll('.landing-shell > main, .landing-shell > footer, .landing-shell > nav')
      .forEach((el) => el.classList.add('dc-intro-reveal'));
    introTimers.current.push(setTimeout(finishIntro, INTRO_SPLIT_MS));
    setIntroReveal(true);
  };

  const skipIntro = () => finishIntro();

  // Drive the split on a timer (6.4s) or when the video ends, whichever first.
  useEffect(() => {
    if (introPhase !== 'pending') return undefined;
    const t = setTimeout(beginIntroReveal, INTRO_SPLIT_AT);
    introTimers.current.push(t);
    document.body.style.overflow = 'hidden';
    return () => {
      clearIntroTimers();
      document.body.style.overflow = '';
      document.querySelectorAll('.landing-shell > main, .landing-shell > footer, .landing-shell > nav')
        .forEach((el) => el.classList.remove('dc-intro-reveal'));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introPhase]);

  useEffect(() => {
    let cancelled = false;
    getDevCompassRankings()
      .then((r) => { if (!cancelled) setRankings(Array.isArray(r) ? r : []); })
      .catch(() => { if (!cancelled) setRankings([]); });
    getUniversities()
      .then((u) => { if (!cancelled) setUniversities(Array.isArray(u) ? u : []); })
      .catch(() => { if (!cancelled) setUniversities([]); });

    // /api/landing aggregate feed — schema-validated inside getLandingStats,
    // falls back to the bundled sample set when the API is unreachable.
    getLandingStats()
      .then((d) => {
        if (cancelled) return;
        const list = (d.countries || [])
          .filter((x) => ['lat', 'lng', 'salary', 'cost'].every((k) => isNum(x[k])))
          .slice(0, 7)
          .map((x) => ({
            name: String(x.name),
            lat: Number(x.lat),
            lng: Number(x.lng),
            salary: Number(x.salary),
            cost: Number(x.cost),
            tuition: isNum(x.tuition) ? Number(x.tuition) : 0,
          }));
        if (list.length >= 3) setLandingCountries(list);
        setLiveStatus({
          live: true,
          records: d.records,
          savedTargets: d.savedTargets,
          countryCount: d.countryCount,
        });
      })
      .catch(() => {
        if (!cancelled) setLiveStatus((prev) => ({ ...prev, live: false }));
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // First-visit smart calibration — deferred until the intro splash fully
  // finishes so the modal never pops over the video/reveal transition.
  const calPrompted = useRef(false);
  useEffect(() => {
    if (calPrompted.current || introPhase !== 'done') return;
    calPrompted.current = true;
    if (loadPreferences()) return;
    const t = setTimeout(() => setCalOpen(true), 900);
    return () => clearTimeout(t);
  }, [introPhase]);

  // "P" persona toggle — the keyboard hint advertises it, so it must work.
  // Ignored while typing or while any modal/drawer is open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'p' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (calOpen || menuOpen || aiMatches) return;
      setPersona((p) => (p === 'developer' ? 'student' : 'developer'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calOpen, menuOpen, aiMatches]);

  // Escape closes the mobile drawer
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Mount the ambient arrival canvas once; it is decorative only — the
  // lazy DottedGlobe remains the interactive data visualization.
  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const ctrl = mountArrivalGlobe(canvasRef.current, {
      mode: persona === 'developer' ? 'dev' : 'stu',
      sectionIds: ['hero', 'methodology', 'map', 'pipeline', 'api', 'final'],
      // Hero alpha lowered so the ambient globe sits behind the hero orb;
      // the #map slot (index 2) keeps the handoff's ~6% dim automatically.
      targets: {
        mobile: [[0.5, 0.3, 0.3, 0.4], [0.5, 0.5, 0.5, 0.12], [0.5, 0.5, 0.4, 0.05], [0.5, 0.5, 0.5, 0.12], [0.5, 0.5, 0.5, 0.12], [0.5, 0.3, 0.28, 1]],
        desktop: [[0.74, 0.5, 0.32, 0.4], [0.77, 0.5, 0.3, 0.25], [0.5, 0.5, 0.4, 0.05], [0.5, 0.5, 0.5, 0.16], [0.76, 0.5, 0.3, 0.4], [0.5, 0.38, 0.3, 1]],
      },
      onEjectComplete: () => setArrivalOverlay(true),
    });
    arrivalRef.current = ctrl;
    return () => {
      ctrl.destroy();
      arrivalRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the ambient globe fed with live countries/universities + persona mode
  useEffect(() => {
    arrivalRef.current?.setData({
      countries: landingCountries,
      universities: universities.filter((u) => isNum(u.lat) && isNum(u.lng)),
      mode: persona === 'developer' ? 'dev' : 'stu',
    });
  }, [landingCountries, universities, persona]);

  // Hide the ambient canvas entirely whenever a real DottedGlobe is on screen
  // (#map section or the hero orb) so two spheres never double-stack.
  const [globeOnScreen, setGlobeOnScreen] = useState(false);
  useEffect(() => {
    const targets = [document.getElementById('map'), document.querySelector('.hero-orb-wrap')].filter(Boolean);
    if (!targets.length || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      setGlobeOnScreen(entries.some((e) => e.isIntersecting));
    }, { threshold: 0.15 });
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Hard-clamp the ambient canvas: hidden while the intro plays or whenever a
  // real DottedGlobe is on screen (#map section or the hero orb).
  useEffect(() => {
    canvasRef.current?.classList.toggle('dc-arrival-hidden', globeOnScreen || introActive);
  }, [globeOnScreen, introActive]);

  // Defensive unmount cleanup: strip any transient body classes/overflow a
  // globe, theme wipe or eject flight may have set so they can't leak into
  // /login or /dashboard.
  useEffect(() => () => {
    document.body.classList.remove('dc-ej');
    document.documentElement.classList.remove('dc-sw');
    document.querySelectorAll('.dc-fl').forEach((el) => el.classList.remove('dc-fl'));
    document.body.style.overflow = '';
  }, []);

  useEffect(() => {
    let previousY = window.scrollY;
    const handleScroll = () => {
      const currentY = window.scrollY;
      setNavHidden(currentY > previousY && currentY > 96);
      previousY = currentY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Push calibration prefs to the backend when a Sanctum session exists.
  // persona is intentionally NOT sent — the account role is authoritative.
  const syncPrefsToApi = (nextPrefs) => {
    if (!isAuthenticated()) return;
    updatePreferences({ calibration_prefs: nextPrefs || null }).catch(() => {});
  };

  const matched = useMemo(
    () => applyPreferences(rankings, universities, prefs, persona),
    [rankings, universities, prefs, persona],
  );

  // Hero "Top Match" preview: active calibration match when calibrated,
  // otherwise the persona's best country straight from the rankings data.
  const topCountry = useMemo(() => {
    if (!rankings.length) return null;
    if (prefs?.calibratedAt) return matched.countries[0] || null;
    if (persona === 'developer') {
      // Same definition as the leaderboard/terminal card: backend order is
      // already sorted by dev_purchasing_power_score, so #1 is rankings[0].
      return rankings[0] || null;
    }
    const valid = rankings.filter((c) => c.avg_tuition_usd && c.avg_student_rent_usd);
    const pool = valid.length ? valid : rankings;
    return [...pool].sort((a, b) =>
      ((a.avg_tuition_usd || 0) + (a.avg_student_rent_usd || 0) * 12) -
      ((b.avg_tuition_usd || 0) + (b.avg_student_rent_usd || 0) * 12))[0];
  }, [rankings, matched.countries, prefs, persona]);

  // Real salary spread across the loaded dataset — replaces the old
  // hardcoded "$3k–$250k" filler figure.
  const salaryRange = useMemo(() => {
    const vals = rankings
      .map((c) => Number(c.avg_salary_usd))
      .filter((v) => Number.isFinite(v) && v > 0);
    if (!vals.length) return null;
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return `$${Math.round(lo / 1000)}k–$${Math.round(hi / 1000)}k`;
  }, [rankings]);

  // Fly camera to the #1 matched hub once data + focus request are ready
  useEffect(() => {
    if (!pendingFocus) return;
    if (rankings.length === 0) return;
    const t = setTimeout(() => {
      document.querySelector('#map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      globeApi.current?.pointOfView(
        { lat: pendingFocus.lat, lng: pendingFocus.lng, altitude: pendingFocus.altitude || 2.2 },
        1600,
      );
      setPendingFocus(null);
    }, 350);
    return () => clearTimeout(t);
  }, [pendingFocus, rankings.length]);

  const handleAiMatch = (overridePersona, overridePrefs) => {
    const p = overridePersona || persona;
    const pr = overridePrefs || prefs || undefined;
    setAiMatches({ loading: true, result: null });
    document.querySelector('#map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    getAiRecommendations({ persona: p, preferences: pr })
      .then((result) => setAiMatches({ loading: false, result }))
      .catch(() => setAiMatches({ loading: false, result: null }));
  };

  // Keep the #map globe in sync with #persona selections — if the row was
  // clicked before the lazy globe mounted, apply the focus once it attaches
  // so scrolling to #map never shows an unfocused/jumping camera.
  useEffect(() => {
    if (!selectedCountry || !globeReady) return;
    const t = setTimeout(() => globeComp.current?.focusCountry?.(selectedCountry), 300);
    return () => clearTimeout(t);
  }, [selectedCountry, globeReady]);

  // "Focus on Map": role-aware — students get the university pin, developers the country
  const focusMatch = (m) => {
    if (!m) return;
    document.querySelector('#map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (persona === 'student') {
      if (globeComp.current?.focusUniversity?.(m.id)) return;
    }
    if (globeComp.current?.focusCountry?.(m.country || m.name)) return;
    // last resort: raw coordinates if we can resolve them
    const uni = universities.find((u) => String(u.id) === String(m.id));
    if (uni) globeComp.current?.flyTo?.(uni.lat, uni.lng, 1.8);
  };

  const handleCalibrationApply = (nextPrefs) => {
    setPrefs(nextPrefs);
    setPersona(nextPrefs.path || 'developer');
    syncPrefsToApi(nextPrefs);
    const fresh = applyPreferences(rankings, universities, nextPrefs, nextPrefs.path);
    const focus = topMatch(fresh.countries, fresh.universities, nextPrefs, nextPrefs.path);
    if (focus) setPendingFocus(focus);
    // end of wizard → AI best-match recommendations (pass fresh values, not stale state)
    setTimeout(() => handleAiMatch(nextPrefs.path || 'developer', nextPrefs), 600);
  };

  const openCalibration = () => {
    setCalOpen(true);
  };

  // Ranked preview list — scores the ambient sample/live countries for the
  // active persona; each row is a real button so keyboard users can focus
  // the arrival globe and the interactive DottedGlobe.
  const rankedPreview = useMemo(() => {
    const maxSal = Math.max(...landingCountries.map((c) => c.salary), 1);
    const scored = landingCountries.map((c, idx) => {
      const raw =
        persona === 'developer'
          ? (sliderVal / 100) * ((c.salary / maxSal) * 100) + (1 - sliderVal / 100) * (100 - c.cost)
          : (100 - c.cost) * 0.6 + (c.tuition <= (sliderVal / 100) * 15 ? 40 : Math.max(0, 40 - (c.tuition - (sliderVal / 100) * 15) * 6));
      return { ...c, idx, raw };
    });
    const maxScore = Math.max(...scored.map((s) => s.raw), 1);
    return scored
      .map((s) => ({ ...s, score: Math.round((s.raw / maxScore) * 100) }))
      .sort((a, b) => b.score - a.score);
  }, [landingCountries, persona, sliderVal]);

  // #final space-eject — opt-in cinematic flight toward /dashboard or /login.
  const targetRoute = isAuthenticated() ? '/dashboard' : '/login';
  const handleLaunchEject = (useOverlay = true) => {
    setMenuOpen(false);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!useOverlay || reduced) {
      navigate(targetRoute);
      return;
    }
    document.body.classList.add('dc-ej');
    const W = window.innerWidth;
    const H = window.innerHeight;
    document.querySelectorAll('.dc-ejectable').forEach((el, i) => {
      el.classList.add('dc-fl');
      const r = el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - W / 2;
      const dy = r.top + r.height / 2 - H / 2;
      const m = Math.hypot(dx, dy) || 1;
      el.style.setProperty('--ex', `${(dx / m) * 1500}px`);
      el.style.setProperty('--ey', `${(dy / m) * 1500}px`);
      el.style.setProperty('--er', `${(Math.random() * 80 - 40).toFixed(1)}deg`);
      el.style.setProperty('--fd', `${Math.min(i * 25, 500)}ms`);
    });
    arrivalRef.current?.triggerEject();
  };

  const replayFlight = () => {
    setArrivalOverlay(false);
    document.body.classList.remove('dc-ej');
    document.querySelectorAll('.dc-fl').forEach((el) => el.classList.remove('dc-fl'));
    arrivalRef.current?.resetEject();
  };

  return (
    <div className="landing-shell">
      {/* Ambient arrival canvas — decorative 2D globe, dims to ~6% behind #map */}
      <canvas ref={canvasRef} className="dc-arrival-canvas" aria-hidden="true" />

      <nav className={`landing-nav dc-ejectable ${navHidden ? 'nav-hidden' : ''}`}>
        <Link
          className="brand"
          to={isAuthenticated() ? '/dashboard' : '/'}
          onClick={() => { if (!isAuthenticated()) window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          aria-label="DevCompass home"
        >
          <span className="brand-mark"><Globe2 size={17} /></span>
          <span>DevCompass</span>
        </Link>
        <div className="nav-links">
          <a {...sectionLinkProps('persona')}>Preview</a>
          <a {...sectionLinkProps('map')}>Explore Map</a>
          <a {...sectionLinkProps('methodology')}>Methodology</a>
          <a {...sectionLinkProps('pipeline')}>API</a>
        </div>
        <div className="nav-actions">
          <ThemeToggle onThemeChange={() => arrivalRef.current?.syncTheme()} />
          {isAuthenticated() ? (
            <button className="nav-cta" onClick={() => navigate('/dashboard')}>Open Dashboard <ArrowRight size={14} /></button>
          ) : (
            <>
              <button className="nav-cta ghost" onClick={() => navigate('/login')}>Sign In</button>
              <button className="nav-cta" onClick={() => navigate('/login')}>Get Started <ArrowRight size={14} /></button>
            </>
          )}
          <button className="mobile-menu" aria-label="Menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
        </div>
      </nav>

      <main>
        <section className="hero-section" id="hero">
          <div className="noise" />
          <div className="hero-grid">
            <div className="hero-copy dc-ejectable">
              <div className="eyebrow"><span className="status-dot" /> {liveStatus.live ? 'Stack Overflow survey data' : 'Sample dataset'} <span className="mono">n ≥ 30 per country</span></div>
              <h1>Global tech<br />purchasing power,<br /><span>decoded.</span></h1>
              <p>Compare real developer wealth, student affordability, and the places where your money goes further.</p>
              <div className="hero-actions">
                <button className="primary-button" onClick={() => document.querySelector('#map')?.scrollIntoView({ behavior: 'smooth' })}>
                  Explore the data <ArrowRight size={16} />
                </button>
                <button className="secondary-button" onClick={openCalibration}>Calibrate my match</button>
              </div>
              <div className="hero-proof">
                <span><strong>{rankings.length || '—'}</strong> countries tracked</span>
                <span><strong>{universities.length || '—'}</strong> universities pinned</span>
              </div>
            </div>

            <div className="hero-orb-wrap dc-ejectable" aria-label="Interactive DevCompass 3D globe">
              <div className="orb-glow" />
              {rankings.length > 0 ? (
                <Suspense fallback={<div className="orb-loader"><Globe2 size={88} /><span>Loading globe</span></div>}>
                  <DottedGlobe
                    rankings={rankings}
                    universities={universities}
                    persona={persona}
                    preferences={prefs}
                    compact
                  />
                </Suspense>
              ) : (
                <div className="orb-loader"><Globe2 size={88} /><span>Loading global data</span></div>
              )}
              {topCountry && (
                <div className="floating-signal">
                  <span>{prefs?.calibratedAt ? 'Your match' : persona === 'developer' ? 'Top match' : 'Top affordable hub'}</span>
                  <strong>{topCountry.name}</strong>
                  <b>{persona === 'developer'
                    ? `${topCountry.dev_purchasing_power_score}/100`
                    : `${fmtTuition(topCountry.avg_tuition_usd)}${Number(topCountry.avg_tuition_usd) > 0 ? '/yr' : ''}`}</b>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* #persona — ranked preview; every row is keyboard-focusable and can
            fly both the ambient canvas and the interactive DottedGlobe */}
        <section className="dc-preview" id="persona">
          <div className="dc-preview-inner">
            <span className="dc-preview-kicker">Preview it yourself</span>
            <h2>One index, <em>two</em> ways to read the world.</h2>
            <label className="dc-preview-slider">
              <span>
                {persona === 'developer'
                  ? `Weight: ${sliderVal}% salary, ${100 - sliderVal}% low cost of living`
                  : `Tuition budget: $${((sliderVal / 100) * 15).toFixed(1)}k a year`}
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={sliderVal}
                onChange={(e) => setSliderVal(Number(e.target.value))}
                aria-label="Ranking weight"
              />
            </label>
            <p className="dc-preview-note">
              Custom-weighted preview — the official leaderboard ranks by developer purchasing power.
            </p>
            <p className="dc-preview-note" aria-live="polite">
              {selectedCountry ? `Globe focused on ${selectedCountry}` : ''}
            </p>
            <div className="dc-preview-list" role="group" aria-label="Ranked countries. Select one to focus the globe">
              {rankedPreview.map((c, rk) => (
                <button
                  key={c.name}
                  type="button"
                  className="dc-preview-row"
                  aria-pressed={selectedCountry === c.name}
                  aria-label={`${c.name}, rank ${rk + 1}, score ${c.score}. Focus the globe`}
                  onClick={() => {
                    setSelectedCountry(c.name);
                    arrivalRef.current?.focusCountry(c.idx, c.lng);
                    globeComp.current?.focusCountry?.(c.name);
                  }}
                >
                  <span className="dc-preview-rank">#{rk + 1}</span>
                  <span className="dc-preview-name">{c.name}</span>
                  <span className="dc-preview-bar"><i style={{ width: `${c.score}%` }} /></span>
                  <span className="dc-preview-score">{c.score}</span>
                </button>
              ))}
            </div>
            <p className="dc-preview-note">
              {liveStatus.live
                ? 'Live data from the DevCompass API.'
                : 'Offline: showing the sample dataset bundled with this page.'}
            </p>
          </div>
        </section>

        <section className="stats-strip dc-ejectable" id="methodology">
          <div><strong>{liveStatus.records > 0 ? fmtNum(liveStatus.records) : '—'}</strong><span>Verified developer records</span></div>
          <div><strong>{rankings.length || '—'}</strong><span>Countries tracked · all interactive</span></div>
          <div><strong>{salaryRange || '—'}</strong><span>Average salary range across tracked countries</span></div>
          <div><strong>{universities.length || '—'}</strong><span>University campuses mapped</span></div>
        </section>

        <section className="map-section dc-ejectable" id="map">
          <div className="section-heading">
            <div>
              <span className="section-kicker">{liveStatus.live ? 'Live country intelligence' : 'Country intelligence'}</span>
              <h2>Where should you build next?</h2>
            </div>
            <div className="keyboard-hints">
              <span><kbd>P</kbd> Persona</span><span><kbd>Drag</kbd> Orbit</span><span><kbd>Scroll</kbd> Zoom</span>
            </div>
          </div>
          <Suspense fallback={<div className="orb-loader"><Globe2 size={88} /><span>Loading globe</span></div>}>
            <DottedGlobe
              ref={globeComp}
              rankings={rankings}
              universities={universities}
              persona={persona}
              preferences={prefs}
              onInstance={(g) => { globeApi.current = g; setGlobeReady((n) => n + 1); }}
              onAiMatch={handleAiMatch}
            />
          </Suspense>
          {aiMatches && (
            <div className="ai-matches-overlay">
              <AiMatches
                loading={aiMatches.loading}
                result={aiMatches.result}
                onClose={() => setAiMatches(null)}
                onFocus={focusMatch}
              />
            </div>
          )}
        </section>

        <section className="bento-section dc-ejectable" id="pipeline">
          <div className="bento-card bento-wide">
            <span className="card-kicker">Purchasing power</span>
            <h3>Nominal salary is only half the story.</h3>
            <p>DevCompass connects salary and localized cost of living into one comparable index.</p>
            <div className="formula"><span>MEDIAN SALARY</span><b>÷</b><span>COST OF LIVING</span><b>=</b><strong>REAL WEALTH</strong></div>
          </div>
          <div className="bento-card">
            <span className="card-kicker">Dual persona</span>
            <h3>One map. Two missions.</h3>
            <p>Switch between career leverage and international student affordability.</p>
            <div className="persona-visual"><Sparkles size={18} /><span>Developer / Student</span></div>
          </div>
          <div className="bento-card code-card">
            <div className="code-head"><span><i /> <i /> <i /></span><button onClick={() => {
              const snippet = `GET /api/rankings\n{\n  "name": "${rankings[0]?.name ?? '…'}",\n  "score": ${rankings[0] ? Number(rankings[0].dev_purchasing_power_score).toFixed(2) : '…'}\n}`;
              navigator.clipboard?.writeText(snippet); setCopiedApi(true); setTimeout(() => setCopiedApi(false), 1500);
            }}>{copiedApi ? <Check key="ok" size={13} className="dc-icon-swap" /> : <Copy key="copy" size={13} className="dc-icon-swap" />} {copiedApi ? 'Copied' : 'Copy'}</button></div>
            <pre><code><b>GET</b> /api/rankings <em>200 OK</em>{'\n'}{'{'}{'\n'}  <span>"name"</span>: "{rankings[0]?.name ?? '…'}",{'\n'}  <span>"score"</span>: {rankings[0] ? Number(rankings[0].dev_purchasing_power_score).toFixed(2) : '…'}{'\n'}{'}'}</code></pre>
          </div>
        </section>
      </main>

      {menuOpen && (
        <div className="mobile-drawer-wrap" onClick={() => setMenuOpen(false)}>
          <aside className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-head">
              <Link className="brand" to={isAuthenticated() ? '/dashboard' : '/'} onClick={() => setMenuOpen(false)}><span className="brand-mark"><Globe2 size={17} /></span>DevCompass</Link>
              <button className="mobile-drawer-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <nav className="mobile-drawer-links">
              <a href="#persona" className={activeSection === 'persona' ? 'active' : undefined} aria-current={activeSection === 'persona' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Preview</a>
              <a href="#map" className={activeSection === 'map' ? 'active' : undefined} aria-current={activeSection === 'map' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Explore Map</a>
              <a href="#methodology" className={activeSection === 'methodology' ? 'active' : undefined} aria-current={activeSection === 'methodology' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Methodology</a>
              <a href="#pipeline" className={activeSection === 'pipeline' ? 'active' : undefined} aria-current={activeSection === 'pipeline' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>API</a>
            </nav>
            <div className="mobile-drawer-actions">
              {isAuthenticated() ? (
                <button className="nav-cta" onClick={() => { setMenuOpen(false); navigate('/dashboard'); }}>Open Dashboard <ArrowRight size={14} /></button>
              ) : (
                <>
                  <button className="secondary-button" onClick={() => { setMenuOpen(false); navigate('/login'); }}>Sign In</button>
                  <button className="nav-cta" onClick={() => { setMenuOpen(false); navigate('/login'); }}>Get Started <ArrowRight size={14} /></button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* #final — opt-in space-eject flight */}
      <section className="dc-final" id="final">
        <h2 className="dc-ejectable">Find your <em>place.</em></h2>
        <p className="dc-ejectable">Your next country is already on the globe.</p>
        <div className="dc-ejectable dc-final-actions">
          <button className="primary-button" onClick={() => navigate(targetRoute)}>
            {isAuthenticated() ? 'Open Dashboard' : 'Open Explorer'}
          </button>
          <button className="secondary-button" onClick={() => handleLaunchEject(true)}>
            Start exploring
          </button>
        </div>
      </section>

      <footer className="dc-ejectable site-footer">
        <Link className="brand" to={isAuthenticated() ? '/dashboard' : '/'}><span className="brand-mark"><Globe2 size={17} /></span>DevCompass</Link>
        <nav className="footer-links" aria-label="Footer">
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
        <span>Built with React, Vite, Laravel & MySQL</span>
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top ↑</button>
      </footer>

      {/* Arrival overlay — shown when the eject flight completes */}
      {arrivalOverlay && (
        <div className="dc-arrival-overlay" role="dialog" aria-modal="true" aria-label="Arrival complete">
          <p>DevCompass</p>
          <h3>Loading your workspace.</h3>
          <div className="dc-final-actions">
            <button type="button" onClick={() => navigate(targetRoute)}>
              {isAuthenticated() ? 'Open Dashboard' : 'Continue to Sign In'}
            </button>
            <button type="button" onClick={replayFlight}>
              Replay the flight
            </button>
          </div>
        </div>
      )}

      {/* One-time intro — two stacked video layers so the split reveal can
          part the frame into left/right halves with a glowing theme seam. */}
      {introActive && (
        <div className={`dc-intro ${introReveal ? 'dc-intro-out' : ''}`} role="dialog" aria-modal="true" aria-label="DevCompass intro">
          <video ref={introVideo} className="dc-intro-video" src="/intro/video_1.mp4" muted playsInline autoPlay preload="auto" onEnded={beginIntroReveal} />
          <div className="dc-intro-bloom" aria-hidden="true" />
          <button type="button" className="dc-intro-skip" onClick={skipIntro}>
            Skip intro
          </button>
        </div>
      )}

      <CalibrationModal
        open={calOpen}
        onClose={() => setCalOpen(false)}
        onApply={handleCalibrationApply}
        initialPersona={persona}
      />
    </div>
  );
}
