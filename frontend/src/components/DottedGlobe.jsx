import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Globe from 'react-globe.gl';
import * as THREE from 'three';
import { Search, X, BadgeCheck, Sparkles, ArrowLeft, Bookmark, Check } from 'lucide-react';
import { TECH_CORRIDORS, MOCK_COUNTRIES } from '../data/mockData';
import { GEO_FEATURES } from '../data/geo';
import { applyPreferences, DEFAULT_PREFS, loadPreferences } from '../utils/matching';
import { analyzeWithAI, isAuthenticated, saveTarget as apiSaveTarget, getTargets, deleteTarget } from '../services/api';
import { fmtUSD, fmtTuition } from '../utils/format';
import { useDcTheme } from '../utils/theme';
import AiAnalysis from './AiAnalysis';

const EMPTY = [];
const RENDERER_CONFIG = { antialias: false, powerPreference: 'high-performance' };

// ---------- WebGL guard ----------

// Probe once per page session: Safari/Sequoia Intel logs an unsuppressable
// "WebGL: context lost." console error for every getContext attempt, so
// StrictMode remounts must not re-probe. VITE_DISABLE_GLOBE='true' skips the
// probe entirely for environments where WebGL is known-broken.
let webglProbeResult = null;
const supportsWebGL = () => {
  if (webglProbeResult !== null) return webglProbeResult;
  if (import.meta.env.VITE_DISABLE_GLOBE === 'true') {
    webglProbeResult = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2')
      || canvas.getContext('webgl')
      || canvas.getContext('experimental-webgl');
    if (!gl) {
      webglProbeResult = false;
      return false;
    }
    // Safari on Intel can hand back a live-looking context that is already
    // lost or missing shader precision state — reject it before <Globe>
    // mounts so we never enter the getShaderPrecisionFormat crash path.
    const usable = !(typeof gl.isContextLost === 'function' && gl.isContextLost())
      && Boolean(gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT));
    // Return the probe context to the browser's context pool — a leaked
    // probe counts against the ~16-context limit Safari enforces.
    try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* extension unavailable */ }
    webglProbeResult = usable;
    return usable;
  } catch {
    webglProbeResult = false;
    return false;
  }
};

// Local error boundary scoped to the globe layer: a renderer crash (e.g.
// getShaderPrecisionFormat on a lost/unsupported context) must never bubble
// up to App's top-level ErrorBoundary and blank the whole page.
class GlobeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('[DottedGlobe] globe render failed, showing fallback:', error);
    this.props.onFailure?.();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Lightweight 2D dotted-globe fallback: renders when WebGL is missing, the
// probe failed, or the context died at runtime. Decorative + non-interactive
// (parent .globe-fallback is pointer-events:none); the real <Globe> path is
// untouched for healthy WebGL browsers.
function GlobeFallback() {
  const canvasRef = useRef(null);
  const dc = useDcTheme();
  const dcRef = useRef(dc);
  useEffect(() => { dcRef.current = dc; }, [dc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const TILT = 0.38;
    const cosT = Math.cos(TILT);
    const sinT = Math.sin(TILT);

    // Fibonacci-sphere dots — same distribution family as arrivalGlobe.js
    // but generated per-mount so the fallback stays self-contained.
    const N = 1500;
    const GA = Math.PI * (3 - Math.sqrt(5));
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(1 - y * y);
      const t = GA * i;
      pts[i * 3] = Math.cos(t) * r;
      pts[i * 3 + 1] = y;
      pts[i * 3 + 2] = Math.sin(t) * r;
    }

    let W = 0;
    let H = 0;
    let raf = 0;
    let rot = 0.6;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const draw = () => {
      const { accent, deepRgb, surfaceRgb } = dcRef.current;
      const accentRgb = [
        parseInt(accent.slice(1, 3), 16) || surfaceRgb[0],
        parseInt(accent.slice(3, 5), 16) || surfaceRgb[1],
        parseInt(accent.slice(5, 7), 16) || surfaceRgb[2],
      ];
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;
      const R = Math.min(W, H) * 0.4;

      // Sphere rim — faint deep→surface gradient edge for depth.
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${deepRgb[0]},${deepRgb[1]},${deepRgb[2]},0.55)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      for (let i = 0; i < N; i++) {
        const x = pts[i * 3];
        const y = pts[i * 3 + 1];
        const z = pts[i * 3 + 2];
        // rotate around Y, then tilt around X
        const xr = x * cosR + z * sinR;
        const zr = -x * sinR + z * cosR;
        const yr = y * cosT - zr * sinT;
        const depth = y * sinT + zr * cosT; // -1 back … +1 front
        if (depth <= -0.15) continue;
        const px = cx + xr * R;
        const py = cy - yr * R;
        const front = (depth + 1) / 2; // 0 back … 1 front
        const alpha = 0.12 + front * 0.75;
        const size = 0.7 + front * 1.1;
        // front dots lean accent, back dots lean surface — keeps the
        // dark-purple palette readable in both themes.
        const mix = front;
        const rC = Math.round(surfaceRgb[0] + (accentRgb[0] - surfaceRgb[0]) * mix);
        const gC = Math.round(surfaceRgb[1] + (accentRgb[1] - surfaceRgb[1]) * mix);
        const bC = Math.round(surfaceRgb[2] + (accentRgb[2] - surfaceRgb[2]) * mix);
        ctx.fillStyle = `rgba(${rC},${gC},${bC},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const frame = (now) => {
      if (!last) last = now;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      rot += dt * 0.12; // ~8s per revolution — calm, ambient speed
      draw();
      if (!reduced) raf = requestAnimationFrame(frame);
    };

    if (reduced) {
      // Reduced motion: one static frame, no animation loop.
      draw();
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="globe-fallback" role="status">
      <canvas ref={canvasRef} className="globe-fallback-canvas" aria-hidden="true" />
      <span className="globe-fallback-label">2D preview — interactive globe unavailable on this device</span>
    </div>
  );
}

// ---------- helpers ----------

const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Normalize any score-ish field to a finite number, or null — used everywhere a score is displayed/sent
const scoreValue = (c) => {
  if (!c) return null;
  const raw = c.dev_purchasing_power_score ?? c.devcompass_score ?? c.score ?? c.pp_score;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

// Student affordability score: cheapest all-in cost → 100, priciest → 0. Always clamped 0–100.
const studentScoreValue = (c, pool = []) => {
  const tuition = Number(c?.avg_tuition_usd);
  const rent = Number(c?.avg_student_rent_usd);
  if (!Number.isFinite(tuition) || !Number.isFinite(rent)) return null;
  const costs = pool
    .map((i) => Number(i.avg_tuition_usd) + Number(i.avg_student_rent_usd) * 12)
    .filter(Number.isFinite);
  if (!costs.length) return null;
  const cost = tuition + rent * 12;
  const min = Math.min(...costs);
  const max = Math.max(...costs);
  const raw = max === min ? 100 : ((max - cost) / (max - min)) * 100;
  return Math.max(0, Math.min(100, Math.round(raw)));
};

const ALIAS = {
  [norm('United States')]: norm('United States of America'),
  [norm('Russia')]: norm('Russian Federation'),
  [norm('South Korea')]: norm('Korea'),
  [norm('Korea')]: norm('South Korea'),
  [norm('Vietnam')]: norm('Viet Nam'),
  [norm('Iran')]: norm('Iran'),
  [norm('Laos')]: norm('Lao PDR'),
  [norm('Syria')]: norm('Syrian Arab Rep.'),
  [norm('Moldova')]: norm('Moldova'),
  [norm('Tanzania')]: norm('Tanzania'),
  [norm('Bahamas')]: norm('Bahamas'),
  [norm('Gambia')]: norm('Gambia'),
  [norm("Côte d'Ivoire")]: norm('Ivory Coast'),
  [norm('Ivory Coast')]: norm("Côte d'Ivoire"),
  [norm('Democratic Republic of the Congo')]: norm('Dem. Rep. Congo'),
  [norm('Republic of the Congo')]: norm('Congo'),
  [norm('Central African Republic')]: norm('Central African Rep.'),
  [norm('Equatorial Guinea')]: norm('Eq. Guinea'),
  [norm('South Sudan')]: norm('S. Sudan'),
  [norm('Bosnia and Herzegovina')]: norm('Bosnia and Herz.'),
  [norm('North Macedonia')]: norm('Macedonia'),
  [norm('Western Sahara')]: norm('W. Sahara'),
  [norm('Dominican Republic')]: norm('Dominican Rep.'),
  [norm('Solomon Islands')]: norm('Solomon Is.'),
  [norm('Falkland Islands')]: norm('Falkland Is.'),
  [norm('United Arab Emirates')]: norm('United Arab Emirates'),
};

const hexToRgba = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

const lerp = (a, b, t) => Math.round(a + (b - a) * t);

const isVerifiedHub = (country) => (country?.developer_count || 0) >= 30;

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const ARC_LABEL_HTML = '<div style="font-family:ui-monospace,monospace;font-size:10px;padding:4px 8px;border-radius:6px;background:color-mix(in srgb, var(--dc-deep) 95%, transparent);color:var(--dc-accent)">Tech corridor</div>';
const arcLabel = () => ARC_LABEL_HTML;

// ---------- university pin element (imperative DOM: htmlElement must return HTMLElement) ----------

function buildUniPinElement(d, callbacks) {
  const el = document.createElement('div');
  el.className = 'uni-pin';
  el.dataset.uniId = d.id;
  el.style.pointerEvents = 'auto';

  const core = document.createElement('span');
  core.className = 'uni-pin-core';
  const pulse = document.createElement('span');
  pulse.className = 'uni-pin-pulse';
  const tag = document.createElement('span');
  tag.className = 'uni-tag mono';
  tag.textContent = `${d.short || d.name} · ${fmtTuition(d.tuition_usd)}`;

  // never let pin presses leak into the globe's orbit/pointer handlers
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onSelectUni(d.id);
  });

  el.append(core, pulse, tag);
  return el;
}

// ---------- selected-university overlay card (React, outside the WebGL layer) ----------

const readSavedTargets = () => {
  try {
    const raw = localStorage.getItem('devcompass_saved_targets');
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch { return []; }
};

function UniCard({ uni, onClose, onSaved, onAnalyze }) {
  const [saved, setSaved] = useState(() => readSavedTargets().some((t) => t.id === uni.id));

  const saveTarget = () => {
    try {
      const list = readSavedTargets();
      if (!list.some((t) => t.id === uni.id)) {
        localStorage.setItem('devcompass_saved_targets', JSON.stringify([...list, { ...uni }]));
      }
      if (isAuthenticated()) {
        apiSaveTarget({
          target_type: 'university',
          target_key: String(uni.id),
          payload: { ...uni },
        }).catch(() => {});
      }
      setSaved(true);
      onSaved?.();
    } catch { /* storage unavailable */ }
  };

  const unsaveTarget = () => {
    try {
      localStorage.setItem(
        'devcompass_saved_targets',
        JSON.stringify(readSavedTargets().filter((t) => t.id !== uni.id)),
      );
    } catch { /* storage unavailable */ }
    if (isAuthenticated()) {
      // best-effort delete of the synced row — find it by target_key first
      getTargets()
        .then((rows) => {
          const hit = (rows || []).find((r) => String(r.target_key) === String(uni.id));
          if (hit?.id != null) deleteTarget(hit.id).catch(() => {});
        })
        .catch(() => {});
    }
    setSaved(false);
  };

  return (
    <aside className="uni-overlay-card" onClick={(e) => e.stopPropagation()}>
      <button className="uni-card-close" onClick={onClose} aria-label="Close"><X size={14} /></button>
      <div className="uni-card-head">
        <span className="uni-card-icon">◆</span>
        <div>
          <strong>{uni.name}</strong>
          <span className="uni-card-place mono">{uni.city}, {uni.country}</span>
        </div>
      </div>
      <div className="uni-card-tuition mono">{fmtTuition(uni.tuition_usd)}<em>{Number(uni.tuition_usd) > 0 ? '/yr tuition' : 'tuition'}</em></div>
      <div className="uni-card-grid">
        <div><span>Monthly rent</span><b>{fmtUSD(uni.rent_usd)}</b></div>
        <div><span>Language</span><b className="uppercase">{uni.language}</b></div>
        <div><span>Scholarships</span><b className={uni.scholarship ? 'scholar-yes' : 'scholar-no'}>{uni.scholarship ? 'Available' : 'Limited'}</b></div>
      </div>
      <button className={`uni-save ${saved ? 'saved' : ''}`} onClick={saved ? unsaveTarget : saveTarget}>
        <Bookmark size={13} /> {saved ? 'Saved — tap to remove' : 'Save Target'}
      </button>
      {onAnalyze && (
        <button className="uni-analyze" onClick={onAnalyze}>
          <Sparkles size={12} /> Analyze with AI
        </button>
      )}
      {uni.website_url && (
        <a className="uni-website" href={uni.website_url} target="_blank" rel="noopener noreferrer">
          Official Website ↗
        </a>
      )}
    </aside>
  );
}

// ---------- memoized WebGL layer: only re-renders when its props actually change ----------

const GlobeView = memo(forwardRef(function GlobeView({
  polygonCapColor,
  polygonStrokeColor,
  polygonLabel,
  onPolygonClick,
  onPolygonHover,
  onGlobeClick,
  arcsData,
  arcColor,
  htmlElementsData,
  htmlElement,
  onGlobeReady,
  accent,
  globeMaterial,
  backgroundColor,
  polygonSideColor,
  width,
  height,
}, ref) {
  return (
    <Globe
      ref={ref}
      width={width}
      height={height}
      globeImageUrl={null}
      globeMaterial={globeMaterial}
      backgroundColor={backgroundColor}
      rendererConfig={RENDERER_CONFIG}
      showAtmosphere
      atmosphereColor={accent}
      atmosphereAltitude={0.16}
      polygonsData={GEO_FEATURES}
      polygonsTransitionDuration={0}
      polygonCapColor={polygonCapColor}
      polygonSideColor={polygonSideColor}
      polygonStrokeColor={polygonStrokeColor}
      polygonAltitude={0.006}
      polygonLabel={polygonLabel}
      onPolygonHover={onPolygonHover}
      onPolygonClick={onPolygonClick}
      arcsData={arcsData}
      arcColor={arcColor}
      arcStroke={0.55}
      arcCurveResolution={24}
      arcsTransitionDuration={0}
      arcDashLength={0.32}
      arcDashGap={0.55}
      arcDashAnimateTime={2200}
      arcLabel={arcLabel}
      htmlElementsData={htmlElementsData}
      htmlElement={htmlElement}
      htmlAltitude={0.035}
      onGlobeClick={onGlobeClick}
      onGlobeReady={onGlobeReady}
      enablePointerInteraction
    />
  );
}));

// ---------- main component ----------

const DottedGlobe = forwardRef(function DottedGlobe({
  rankings = [],
  universities = [],
  persona = 'developer',
  onPersonaChange,
  preferences = null,
  compact = false,
  className = '',
  onInstance = null,
  onAiMatch = null,
}, ref) {
  const globeEl = useRef(null);
  const wrapRef = useRef(null);
  // three-render-objects defaults canvas size to window.innerWidth/Height —
  // without explicit px the globe is clipped by the container's overflow.
  // Measure the wrapper and feed real dimensions to <Globe>.
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const controlsRef = useRef(null);
  const resumeTimer = useRef(null);
  const hoverRef = useRef(false);
  const onInstanceRef = useRef(onInstance);
  onInstanceRef.current = onInstance;

  const [search, setSearch] = useState('');
  const [drawerCountry, setDrawerCountry] = useState(null);
  const [selectedGeoKey, setSelectedGeoKey] = useState(null);
  const [selectedUni, setSelectedUni] = useState(null);
  const [savedToast, setSavedToast] = useState(false);
  const [aiPanel, setAiPanel] = useState(null); // { title, loading, result }
  const [hoveredKey, setHoveredKey] = useState(null);
  const pinCallbacks = useRef({});
  const pinElements = useRef(new Map());
  // true once WebGL is known-missing or the context died — swaps <Globe>
  // for a lightweight fallback instead of crashing the page.
  const [webglDead, setWebglDead] = useState(() => !supportsWebGL());
  const ctxCanvasRef = useRef(null);

  const dc = useDcTheme();
  // Persona accents come from the shared --dc-* palette: developer = accent,
  // student = secondary accent (forest-gold) or sage — identical on / and /dashboard.
  const accent = persona === 'developer' ? dc.accent : dc.accent2;
  const prefs = preferences || DEFAULT_PREFS;

  // globeImageUrl is null — without an explicit material the untextured sphere
  // renders with three.js' default white Phong material (bright specular patches).
  const globeMaterial = useMemo(
    () => new THREE.MeshPhongMaterial({ color: dc.deepInt, specular: dc.accentInt || dc.deepInt, shininess: 8 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dc.deep, dc.accent],
  );
  useEffect(() => () => globeMaterial.dispose(), [globeMaterial]);

  // ---------- rotation via OrbitControls (no React state -> no re-renders) ----------

  const applyAutoRotate = useCallback(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = !hoverRef.current;
  }, []);

  const handlePointerEnter = useCallback(() => {
    hoverRef.current = true;
    if (controlsRef.current) controlsRef.current.autoRotate = false;
  }, []);
  const handlePointerLeave = useCallback(() => {
    hoverRef.current = false;
    clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(applyAutoRotate, 3000);
  }, [applyAutoRotate]);
  useEffect(() => () => clearTimeout(resumeTimer.current), []);

  // keep the WebGL canvas matched to the wrapper (mount, resize, layout shifts)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setViewport((prev) => (
        prev.w === Math.round(w) && prev.h === Math.round(h)
          ? prev
          : { w: Math.round(w), h: Math.round(h) }
      ));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---------- render-loop pause when off-screen / tab hidden ----------

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      const g = globeEl.current;
      if (!g) return;
      if (entry.isIntersecting) g.resumeAnimation?.();
      else g.pauseAnimation?.();
    }, { threshold: 0 });
    io.observe(el);
    const onVisibility = () => {
      const g = globeEl.current;
      if (!g) return;
      if (document.hidden) g.pauseAnimation?.();
      else g.resumeAnimation?.();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const onContextLost = useCallback(() => {
    setWebglDead(true);
  }, []);

  // Detach the context-loss listener on unmount (the canvas itself dies with
  // GlobeView, but be explicit for hot-reload / strict-mode double-mounts).
  useEffect(() => () => {
    const canvas = ctxCanvasRef.current;
    if (canvas) canvas.removeEventListener('webglcontextlost', onContextLost);
    ctxCanvasRef.current = null;
  }, [onContextLost]);

  const handleGlobeFailure = useCallback(() => {
    setWebglDead(true);
  }, []);

  const onGlobeReady = useCallback(() => {
    // globe.gl fires onGlobeReady with NO argument — the instance comes from
    // the React ref, which is already populated by mount time.
    const g = globeEl.current;
    if (!g || typeof g.pointOfView !== 'function') return;
    try { onInstanceRef.current?.(g); } catch { /* host callback must never break the globe */ }
    try { g.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); } catch { /* renderer not ready */ }
    // Runtime context loss (GPU reset, Safari Intel quirks) → degrade to the
    // fallback view instead of letting three.js throw inside <Globe>.
    try {
      const canvas = g.renderer?.().domElement;
      if (canvas instanceof HTMLCanvasElement && ctxCanvasRef.current !== canvas) {
        ctxCanvasRef.current?.removeEventListener('webglcontextlost', onContextLost);
        ctxCanvasRef.current = canvas;
        canvas.addEventListener('webglcontextlost', onContextLost);
      }
    } catch { /* renderer/canvas unavailable */ }
    try {
      const controls = g.controls?.();
      if (controls) {
        controlsRef.current = controls;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.6;
        controls.addEventListener('start', () => { controls.autoRotate = false; });
        controls.addEventListener('end', () => {
          clearTimeout(resumeTimer.current);
          resumeTimer.current = setTimeout(applyAutoRotate, 3000);
        });
      }
    } catch { /* controls unavailable on this renderer */ }
  }, [applyAutoRotate, onContextLost]);

  // latest data for imperative handlers (synced post-render, no render-time ref reads)
  const liveData = useRef({ pinUnis: EMPTY, matchedCountries: EMPTY, rankings: EMPTY, universities: EMPTY, geoLookup: null });

  const findCountry = (nameOrCode) => {
    const { rankings: rks } = liveData.current;
    const q = String(nameOrCode || '');
    const nq = norm(q);
    const pool = [...(rks || []), ...MOCK_COUNTRIES];
    return pool.find((c) => c.name === q)
      || pool.find((c) => (c.abbreviation || '').toUpperCase() === q.toUpperCase())
      || pool.find((c) => nq && (norm(c.name).includes(nq) || nq.includes(norm(c.name))));
  };

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng, altitude = 2.2) => {
      try { globeEl.current?.pointOfView({ lat, lng, altitude }, 1600); } catch { /* globe not ready */ }
    },
    // select a university (UniCard opens) and fly to it — id first, name fallback
    focusUniversity: (idOrName) => {
      const { pinUnis: pins, universities: unis } = liveData.current;
      const q = String(idOrName || '');
      const uni = (pins || []).find((u) => String(u.id) === q)
        || (unis || []).find((u) => String(u.id) === q)
        || (unis || []).find((u) => norm(u.name) === norm(q))
        || (pins || []).find((u) => norm(u.name).includes(norm(q)));
      if (!uni) return false;
      setSelectedUni(uni);
      if (uni.lat != null) {
        try { globeEl.current?.pointOfView({ lat: uni.lat, lng: uni.lng, altitude: 1.8 }, 1000); } catch { /* globe not ready */ }
      }
      return true;
    },
    // select a country (right drawer opens) and fly to its coordinates/centroid
    focusCountry: (nameOrCode) => {
      const country = findCountry(nameOrCode);
      if (!country) return false;
      setSelectedUni(null);
      setDrawerCountry(country);
      const key = liveData.current.geoLookup?.countryGeoKeys?.get(norm(country.name)) || null;
      setSelectedGeoKey(key);
      if (country.lat != null) {
        try { globeEl.current?.pointOfView({ lat: country.lat, lng: country.lng, altitude: 2.0 }, 1000); } catch { /* globe not ready */ }
      }
      return true;
    },
    globe: () => globeEl.current,
  }), []);

  // ---------- country lookup (built once per rankings change) ----------

  const byKey = useMemo(() => {
    const map = {};
    rankings.forEach((c) => { map[norm(c.name)] = c; });
    return map;
  }, [rankings]);

  // geoKey -> { data, geoName, countryKey }
  const geoLookup = useMemo(() => {
    const m = new Map();
    const countryGeoKeys = new Map();
    for (const f of GEO_FEATURES) {
      const geoName = f.properties?.name || '';
      const k = norm(geoName);
      const data = byKey[ALIAS[k] || k] || byKey[k] || null;
      m.set(k, { data, geoName });
      if (data && !countryGeoKeys.has(norm(data.name))) countryGeoKeys.set(norm(data.name), k);
    }
    return { byGeoKey: m, countryGeoKeys };
  }, [byKey]);

  // ---------- calibration-aware matching ----------

  const { countries: matchedCountries, universities: matchedUnis } = useMemo(
    () => applyPreferences(rankings, universities, prefs, persona),
    [rankings, universities, prefs, persona],
  );
  const matchedKeys = useMemo(
    () => new Set(matchedCountries.map((c) => norm(c.name))),
    [matchedCountries],
  );

  const showUnis = persona === 'student';
  const pinUnis = showUnis ? matchedUnis : EMPTY;

  // ---------- AI advisor ----------

  // Plain function (not useCallback): needs fresh matchedCountries/persona at click time
  const openAiAnalysis = ({ country, university = null }) => {
    const metrics = country ? {
      avg_salary_usd: country.avg_salary_usd,
      cost_of_living_index: country.cost_of_living_index,
      // same score the drawer shows: student affordability score in student mode
      dev_purchasing_power_score: persona === 'student'
        ? (studentScoreValue(country, matchedCountries) ?? scoreValue(country))
        : scoreValue(country),
      developer_count: country.developer_count,
      avg_tuition_usd: country.avg_tuition_usd,
      avg_student_rent_usd: country.avg_student_rent_usd,
    } : {};

    // University pin fallback: never send $0 all-in cost to the advisor
    if (university && !((metrics.avg_tuition_usd || 0) + (metrics.avg_student_rent_usd || 0) * 12)) {
      metrics.avg_tuition_usd = university.tuition_usd;
      metrics.avg_student_rent_usd = university.rent_usd;
    }

    const title = university?.name || country?.name || 'Analysis';
    setAiPanel({ title, loading: true, result: null });
    analyzeWithAI({
      country: country?.name || university?.country || 'Unknown',
      persona,
      metrics,
      calibration_prefs: loadPreferences(),
      university,
    }).then((result) => {
      setAiPanel((p) => (p ? { ...p, loading: false, result } : p));
    }).catch(() => {
      setAiPanel((p) => (p ? { ...p, loading: false, result: null } : p));
    });
  };

  // keep imperative handlers fed with the latest matched data
  useEffect(() => {
    liveData.current = { pinUnis, matchedCountries, rankings, universities, geoLookup };
  });

  const costRange = useMemo(() => {
    const costs = rankings
      .map((c) => Number(c.avg_tuition_usd) + Number(c.avg_student_rent_usd) * 12)
      .filter(Number.isFinite);
    return costs.length ? { min: Math.min(...costs), max: Math.max(...costs) } : null;
  }, [rankings]);

  const countryScore = useCallback((data) => {
    if (!data) return null;
    if (persona === 'developer') return scoreValue(data);
    // Number() coercion + finite guard — a NaN score would otherwise produce
    // rgba(NaN,NaN,NaN,1), which Three.js can't parse (falls back to white).
    const tuition = Number(data.avg_tuition_usd);
    const rent = Number(data.avg_student_rent_usd);
    if (!Number.isFinite(tuition) || !Number.isFinite(rent) || !costRange) return null;
    const cost = tuition + rent * 12;
    return costRange.max === costRange.min
      ? 100
      : ((costRange.max - cost) / (costRange.max - costRange.min)) * 100;
  }, [persona, costRange]);

  const accentRgb = useMemo(() => hexToRgb(accent), [accent]);

  const capColorForData = useCallback((data) => {
    // Every country gets the muted landmass fill so continents read against
    // the sphere; scored/matched countries lerp toward the accent on top.
    let [r, g, b] = dc.landRgb;
    if (data) {
      const score = countryScore(data);
      if (score != null && Number.isFinite(score)) {
        const t = Math.max(0, Math.min(1, score / 100));
        r = lerp(r, accentRgb.r, t);
        g = lerp(g, accentRgb.g, t);
        b = lerp(b, accentRgb.b, t);
      }
      if (matchedKeys.has(norm(data.name))) {
        r = lerp(r, accentRgb.r, 0.4);
        g = lerp(g, accentRgb.g, 0.4);
        b = lerp(b, accentRgb.b, 0.4);
      }
    }
    // Belt-and-braces: never emit an unparseable color string.
    if (![r, g, b].every(Number.isFinite)) [r, g, b] = dc.landRgb;
    return `rgba(${r},${g},${b},1)`;
  }, [countryScore, accentRgb, matchedKeys, dc.landRgb]);

  // Precompute every country's cap color once — accessors become map.get()
  const capColorMap = useMemo(() => {
    const m = new Map();
    for (const [k, entry] of geoLookup.byGeoKey) {
      m.set(k, capColorForData(entry.data));
    }
    return m;
  }, [geoLookup, capColorForData]);

  const selectedCapColor = useMemo(() => hexToRgba(accent, 0.5), [accent]);

  // ---------- stable globe props ----------

  const arcsData = useMemo(
    () => TECH_CORRIDORS.map((c) => ({
      startLat: c.start.lat, startLng: c.start.lng,
      endLat: c.end.lat, endLng: c.end.lng,
      color: accent,
    })),
    [accent],
  );

  const arcColor = useCallback(
    (a) => [hexToRgba(a.color || accent, 0), hexToRgba(a.color || accent, 0.95), hexToRgba(a.color || accent, 0)],
    [accent],
  );

  pinCallbacks.current = {
    onSelectUni: (id) => {
      const uni = pinUnis.find((u) => u.id === id);
      const opening = selectedUni?.id !== id && uni;
      setSelectedUni(opening ? uni : null);
      if (opening) {
        globeEl.current?.pointOfView({ lat: opening.lat, lng: opening.lng, altitude: 1.8 }, 1400);
      }
    },
  };

  // Only render pins with sane coordinates — a null/garbage lat/lng would
  // otherwise project to (0,0) mid-Atlantic and look like a phantom campus.
  const htmlElementsData = useMemo(
    () => pinUnis.filter((u) => {
      const la = Number(u.lat);
      const ln = Number(u.lng);
      return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
    }),
    [pinUnis],
  );

  const htmlElement = useCallback((d) => {
    let el = pinElements.current.get(d.id);
    if (!el) {
      el = buildUniPinElement(d, pinCallbacks.current);
      pinElements.current.set(d.id, el);
    }
    return el;
  }, []);

  // toggle .open on cached pin elements — no globe layer update needed
  useEffect(() => {
    pinElements.current.forEach((el, id) => {
      el.classList.toggle('open', id === selectedUni?.id);
    });
  }, [selectedUni]);

  // close the university card on Escape
  useEffect(() => {
    if (!selectedUni) return;
    const onKey = (e) => { if (e.key === 'Escape') setSelectedUni(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedUni]);

  // brief confirmation toast after saving a target — auto-dismiss
  useEffect(() => {
    if (!savedToast) return;
    const t = setTimeout(() => setSavedToast(false), 3500);
    return () => clearTimeout(t);
  }, [savedToast]);

  const searchResults = search.trim()
    ? matchedCountries.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 6)
    : [];

  const selectCountry = useCallback((country, geoKey = null) => {
    if (!country) return;
    setSelectedUni(null);
    setDrawerCountry(country);
    const key = geoKey || geoLookup.countryGeoKeys.get(norm(country.name)) || null;
    setSelectedGeoKey(key);
    if (country.lat != null) {
      globeEl.current?.pointOfView({ lat: country.lat, lng: country.lng, altitude: 2.1 }, 1400);
    }
  }, [geoLookup]);

  const chooseSearchResult = (country) => {
    selectCountry(country);
    setSearch('');
  };

  const polygonCapColor = useCallback((f) => {
    const k = norm(f.properties?.name || '');
    if (k === selectedGeoKey) return selectedCapColor;
    return capColorMap.get(k) || dc.landRgba;
  }, [capColorMap, selectedGeoKey, selectedCapColor, dc.landRgba]);

  const polygonStrokeColor = useCallback((f) => {
    const k = norm(f.properties?.name || '');
    if (k === selectedGeoKey) return accent;
    // Accent-tinted strokes stay visible in dark AND light themes (plain
    // white disappears against light-theme landmasses).
    if (hoveredKey === k) return hexToRgba(accent, 0.6);
    return geoLookup.byGeoKey.get(k)?.data ? hexToRgba(accent, 0.22) : hexToRgba(accent, 0.1);
  }, [geoLookup, selectedGeoKey, hoveredKey, accent]);

  const polygonLabel = useCallback((f) => {
    const k = norm(f.properties?.name || '');
    const entry = geoLookup.byGeoKey.get(k);
    const data = entry?.data || null;
    const name = data?.name || entry?.geoName || '';
    const badge = !data
      ? '<span style="color:var(--dc-muted)">Emerging Data · n &lt; 30</span>'
      : isVerifiedHub(data)
        ? '<span style="color:var(--emerald)">Verified Hub</span>'
        : '<span style="color:var(--amber)">Emerging Data</span>';
    const metric = data
      ? (persona === 'developer'
        ? `PP ${scoreValue(data) ?? '—'} · ${fmtUSD(data.avg_salary_usd)}`
        : `${fmtTuition(data.avg_tuition_usd)} tuition`)
      : 'Insufficient survey sample';
    return `<div style="font-family:ui-monospace,monospace;font-size:11px;line-height:1.5;padding:8px 10px;border:1px solid var(--dc-border);border-radius:8px;background:color-mix(in srgb, var(--dc-deep) 95%, transparent);color:var(--dc-fg);max-width:220px">
      <strong style="display:block;color:var(--dc-fg)">${esc(name)}</strong>
      <span style="color:var(--dc-muted)">${metric}</span><br/>${badge}
    </div>`;
  }, [geoLookup, persona]);

  const onPolygonClick = useCallback((f) => {
    const k = norm(f.properties?.name || '');
    const entry = geoLookup.byGeoKey.get(k);
    if (entry?.data) selectCountry(entry.data, k);
    else {
      setSelectedUni(null);
      setDrawerCountry({ name: entry?.geoName || '', emerging: true });
      setSelectedGeoKey(k);
    }
  }, [geoLookup, selectCountry]);

  const onPolygonHover = useCallback((f) => {
    setHoveredKey(f ? norm(f.properties?.name || '') : null);
  }, []);

  const onGlobeClick = useCallback(() => {
    setSelectedUni(null);
    setDrawerCountry(null);
    setSelectedGeoKey(null);
  }, []);

  const studentScore = (c) => studentScoreValue(c, matchedCountries);

  const isVerified = drawerCountry && !drawerCountry.emerging && isVerifiedHub(drawerCountry);

  // Single score source shared by the drawer display — never NaN
  const drawerScore = drawerCountry && !drawerCountry.emerging
    ? (persona === 'developer' ? scoreValue(drawerCountry) : studentScore(drawerCountry))
    : null;

  return (
    <div
      ref={wrapRef}
      className={`dotted-globe ${compact ? 'compact' : ''} ${className}`}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {viewport.w > 0 && viewport.h > 0 && !webglDead && (
      <GlobeErrorBoundary fallback={<GlobeFallback />} onFailure={handleGlobeFailure}>
      <GlobeView
        ref={globeEl}
        polygonCapColor={polygonCapColor}
        polygonStrokeColor={polygonStrokeColor}
        polygonLabel={polygonLabel}
        onPolygonClick={onPolygonClick}
        onPolygonHover={onPolygonHover}
        onGlobeClick={onGlobeClick}
        arcsData={arcsData}
        arcColor={arcColor}
        htmlElementsData={htmlElementsData}
        htmlElement={htmlElement}
        onGlobeReady={onGlobeReady}
        accent={accent}
        globeMaterial={globeMaterial}
        backgroundColor="rgba(0,0,0,0)"
        polygonSideColor={dc.deep}
        width={viewport.w}
        height={viewport.h}
      />
      </GlobeErrorBoundary>
      )}

      {webglDead && viewport.w > 0 && viewport.h > 0 && <GlobeFallback />}

      {selectedUni && (
        <UniCard
          uni={selectedUni}
          onClose={() => setSelectedUni(null)}
          onSaved={() => setSavedToast(true)}
          onAnalyze={() => {
            const c = matchedCountries.find((x) => norm(x.name) === norm(selectedUni.country));
            openAiAnalysis({ country: c || null, university: selectedUni });
          }}
        />
      )}

      {aiPanel && (
        <AiAnalysis
          overlay
          title={aiPanel.title}
          loading={aiPanel.loading}
          result={aiPanel.result}
          onClose={() => setAiPanel(null)}
        />
      )}

      {savedToast && (
        <div className="save-toast" role="status">
          <span><Check size={13} /> Saved</span>
          <Link to="/dashboard">View in Dashboard →</Link>
        </div>
      )}

      {!compact && (
        <>
          <div className="map-toolbar">
            {onPersonaChange && (
              <div className="segmented persona-toggle">
                <button className={persona === 'developer' ? 'active developer' : ''} onClick={() => onPersonaChange('developer')}>Developer</button>
                <button className={persona === 'student' ? 'active student' : ''} onClick={() => onPersonaChange('student')}>Student</button>
              </div>
            )}
            {onAiMatch && (
              <button className="ai-match-btn" onClick={onAiMatch}>
                <Sparkles size={13} /> AI Match Me
              </button>
            )}
          </div>

          <label className="country-search">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${matchedCountries.length} matched hubs...`} />
          </label>
          {searchResults.length > 0 && (
            <div className="search-results">
              {searchResults.map((country) => (
                <button key={country.id ?? country.name} onClick={() => chooseSearchResult(country)}>
                  <span>{country.name}</span><b>{country.abbreviation}</b>
                </button>
              ))}
            </div>
          )}
          <div className="coords-hud">
            <span>{persona.toUpperCase()} MODE</span>
            <span>{matchedCountries.length} MATCHED</span>
            {showUnis && <span>{pinUnis.length} UNIVERSITIES</span>}
          </div>
        </>
      )}

      {drawerCountry && (
            <aside className="intelligence-drawer">
              <button
                type="button"
                className="drawer-back"
                onClick={() => { setDrawerCountry(null); setSelectedGeoKey(null); }}
              >
                <ArrowLeft size={13} /> All countries
              </button>
              <div className="drawer-head">
                <div>
                  <span>{drawerCountry.abbreviation || '—'}</span>
                  <h3>{drawerCountry.name}</h3>
                </div>
                <button className="drawer-close" onClick={() => { setDrawerCountry(null); setSelectedGeoKey(null); }} aria-label="Close"><X size={15} /></button>
              </div>

              {drawerCountry.emerging || !drawerCountry.avg_salary_usd ? (
                <>
                  <div className="drawer-score"><strong>—</strong><span>EMERGING DATA</span></div>
                  <div className="drawer-metrics">
                    <div><span>Survey sample</span><b>n &lt; 30</b></div>
                    <div><span>Status</span><b>Collecting data</b></div>
                  </div>
                  <button className="drawer-cta">Notify me when data lands</button>
                </>
              ) : (
                <>
                  <div className="drawer-score">
                    <strong>{drawerScore ?? '—'}</strong>
                    <span>DEVCOMPASS SCORE / 100</span>
                  </div>
                  <div className="drawer-badges">
                    {isVerified
                      ? <span className="badge verified"><BadgeCheck size={12} /> Verified Hub</span>
                      : <span className="badge emerging">Emerging Data · n &lt; 30</span>}
                  </div>
                  <div className="drawer-metrics">
                    {persona === 'developer' ? (
                      <>
                        <div><span>Average salary</span><b>{fmtUSD(drawerCountry.avg_salary_usd)}</b></div>
                        <div><span>Cost of living</span><b>{drawerCountry.cost_of_living_index}</b></div>
                        <div><span>Verified developers</span><b>{drawerCountry.developer_count}</b></div>
                      </>
                    ) : (
                      <>
                        <div><span>Avg. annual tuition</span><b>{fmtTuition(drawerCountry.avg_tuition_usd)}</b></div>
                        <div><span>Avg. monthly rent</span><b>{fmtUSD(drawerCountry.avg_student_rent_usd)}</b></div>
                      </>
                    )}
                  </div>
                  <button
                    className="drawer-cta"
                    onClick={() => openAiAnalysis({ country: drawerCountry })}
                  >
                    Analyze {drawerCountry.name} with AI Advisor
                  </button>
                </>
              )}
            </aside>
          )}
    </div>
  );
});

export default DottedGlobe;
