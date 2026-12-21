// src/globe/arrivalGlobe.js
// Ambient 2D-canvas "arrival" globe — decorative background layer only.
// The interactive data visualization remains the lazy-loaded DottedGlobe.
const RD = Math.PI / 180;
const TP = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (v) => 1 - Math.pow(1 - v, 3);

// Hardened CSS color parser: supports #RGB, #RRGGBB, rgb(), rgba(), color-mix(), etc.
// Never returns NaN.
let probeCtx = null;
export function parseCssColor(raw, fallback = [184, 175, 204]) {
  if (!raw || typeof raw !== 'string') return fallback;
  const s = raw.trim();

  if (/^#[0-9a-f]{6}$/i.test(s)) {
    return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  }
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return [
      parseInt(s[1] + s[1], 16),
      parseInt(s[2] + s[2], 16),
      parseInt(s[3] + s[3], 16),
    ];
  }

  // Browser-native resolution for rgb(), rgba(), color-mix(), oklch(), etc.
  if (typeof document !== 'undefined') {
    if (!probeCtx) {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      probeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    if (probeCtx) {
      probeCtx.clearRect(0, 0, 1, 1);
      probeCtx.fillStyle = '#000000';
      probeCtx.fillStyle = s;
      const computed = probeCtx.fillStyle;
      const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(computed);
      if (m) return [+m[1], +m[2], +m[3]];
      if (/^#[0-9a-f]{6}$/i.test(computed)) {
        return [
          parseInt(computed.slice(1, 3), 16),
          parseInt(computed.slice(3, 5), 16),
          parseInt(computed.slice(5, 7), 16),
        ];
      }
      probeCtx.fillRect(0, 0, 1, 1);
      const px = probeCtx.getImageData(0, 0, 1, 1).data;
      if (px && px.length >= 3) return [px[0], px[1], px[2]];
    }
  }
  return fallback;
}

export function rgbaStr(rgb, alpha) {
  const [r, g, b] = rgb;
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
}

const ll = (la, ln, r = 1) => {
  const a = la * RD;
  const b = ln * RD;
  return [Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r];
};

const REG = [
  [3, 0, 36, 32, 0], [52, 15, 17, 28, 0.12], [45, -100, 28, 45, 0.28],
  [18, -90, 10, 14, 0.3], [-15, -60, 30, 22, 0.32], [45, 90, 28, 55, 0.42],
  [22, 78, 12, 12, 0.42], [5, 110, 10, 18, 0.46], [-25, 134, 14, 22, 0.52],
];

function buildGlobePoints() {
  const P = [];
  const N = 5200;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const th = ga * i;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const la = Math.asin(y) / RD;
    const ln = Math.atan2(x, z) / RD;
    const nz = Math.sin(la * 0.37 + ln * 0.21) * Math.sin(la * 0.13 - ln * 0.29) * 0.35;
    let dl = -1;
    for (const g of REG) {
      if (((la - g[0]) / g[2]) ** 2 + ((ln - g[1]) / g[3]) ** 2 < 1 + nz) {
        dl = g[4];
        break;
      }
    }
    const land = dl >= 0;
    if (!land && i % 4) continue;
    const h = Math.random();
    const o = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
    const k = (2 + Math.random() * 4) / (Math.hypot(...o) || 1);
    P.push({
      x, y, z,
      ox: o[0] * k, oy: o[1] * k, oz: o[2] * k,
      d: land ? dl : Math.random() * 0.6,
      l: land,
      t: h < 0.22 ? 0 : h < 0.6 ? 1 : 2,
    });
  }
  return P;
}

const DEFAULT_SECTION_IDS = ['hero', 'persona', 'map', 'cred', 'api', 'final'];
const MOBILE_TARGETS = [[0.5, 0.27, 0.3, 1], [0.5, 0.5, 0.5, 0.16], [0.5, 0.5, 0.4, 0.06], [0.5, 0.5, 0.5, 0.16], [0.5, 0.5, 0.5, 0.16], [0.5, 0.3, 0.28, 1]];
const DESKTOP_TARGETS = [[0.72, 0.5, 0.34, 1], [0.77, 0.5, 0.31, 1], [0.5, 0.5, 0.4, 0.06], [0.5, 0.5, 0.5, 0.2], [0.76, 0.5, 0.3, 0.5], [0.5, 0.38, 0.3, 1]];

export function mountArrivalGlobe(canvas, options = {}) {
  const cx = canvas.getContext('2d');
  if (!cx) return { destroy() {}, syncTheme() {}, setData() {}, focusCountry() {}, triggerEject() {}, resetEject() {} };

  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stars = Array.from({ length: 380 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
  const points = buildGlobePoints();
  const ARC = [[1, 4], [0, 3], [2, 5], [6, 3], [4, 5]];

  let W = window.innerWidth;
  let H = window.innerHeight;
  let mob = W < 780;
  let countries = [];
  let countryVecs = [];
  let uniPins = [];
  let mode = options.mode || 'dev';
  let selectedIdx = 0;
  let focusAngle = null;
  let focusUntil = 0;
  let sectionIdx = 0;
  let rot = 0;
  let tilt = 0.35;
  let my = 0;
  let fa = 0;
  let ej = 0;
  let chg = 0;
  let ejOn = false;
  let ejectNotified = false;
  let rafId = 0;
  let T0 = performance.now();
  let last = T0;
  const off = RM ? 7 : 2.6; // non-blocking immediate assembly
  let g = { x: 0.7, y: 0.5, r: 0.36, a: 1 };

  // tokens.css exposes the palette as --dc-* custom properties.
  let palette = { fg: [245, 242, 255], accent: [150, 113, 246], sage: [188, 166, 255], surface: [59, 32, 112], bg: [21, 11, 43], halo: [150, 113, 246] };

  function syncTheme() {
    const cs = getComputedStyle(document.documentElement);
    const fg = parseCssColor(cs.getPropertyValue('--dc-fg'));
    const accent = parseCssColor(cs.getPropertyValue('--dc-accent'));
    const sage = parseCssColor(cs.getPropertyValue('--dc-sage'));
    const surface = parseCssColor(cs.getPropertyValue('--dc-surface'));
    const bg = parseCssColor(cs.getPropertyValue('--dc-bg'));
    const isLight = document.documentElement.dataset.theme === 'light';
    palette = { fg, accent, sage, surface, bg, halo: isLight ? surface : accent };
  }
  syncTheme();

  function resize() {
    const D = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    mob = W < 780;
    canvas.width = W * D;
    canvas.height = H * D;
    cx.setTransform(D, 0, 0, D, 0, 0);
  }
  resize();

  const onPointerMove = (e) => { my = e.clientY / (H || 1) - 0.5; };
  const sectionIds = Array.isArray(options.sectionIds) && options.sectionIds.length
    ? options.sectionIds
    : DEFAULT_SECTION_IDS;
  const mobileTargets = options.targets?.mobile || MOBILE_TARGETS;
  const desktopTargets = options.targets?.desktop || DESKTOP_TARGETS;

  const onScroll = () => {
    const mid = window.innerHeight / 2;
    sectionIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) sectionIdx = idx;
    });
  };

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const getTarget = () => {
    // index 2 is the #map slot — the ambient globe dims to ~6% alpha there so
    // the interactive DottedGlobe stays the primary visualization.
    return (mob ? mobileTargets : desktopTargets)[sectionIdx] || desktopTargets[0];
  };

  function frame(now) {
    const t = (now - T0) / 1000 + off;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ej = clamp(ej + (ejOn ? dt / 2.4 : -dt / 0.9));

    cx.clearRect(0, 0, W, H);
    cx.globalAlpha = 1;

    // Stars
    const wp = Math.max(chg * 0.22, ej);
    const sp = RM ? 0 : 0.0012 + wp * 0.06;
    cx.strokeStyle = rgbaStr(palette.fg, 1);
    cx.fillStyle = rgbaStr(palette.fg, 1);
    cx.lineWidth = 1.1;

    for (const s of stars) {
      s.z -= sp * (0.4 + s.z * 0.6);
      if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
      const k = (W * 0.28) / s.z;
      const X = W / 2 + s.x * k;
      const Y = H / 2 + s.y * k;
      cx.globalAlpha = clamp((1 - s.z) * 0.9, 0, 0.9) * 0.55;
      if (!RM && wp > 0.02) {
        const k2 = (W * 0.28) / (s.z + sp * 8 + 0.02);
        cx.beginPath();
        cx.moveTo(W / 2 + s.x * k2, H / 2 + s.y * k2);
        cx.lineTo(X, Y);
        cx.stroke();
      } else {
        cx.fillRect(X, Y, 1.4, 1.4);
      }
    }

    const gt = getTarget();
    g.x += (gt[0] - g.x) * (RM ? 1 : 0.06);
    g.y += (gt[1] - g.y) * (RM ? 1 : 0.06);
    g.r += (gt[2] - g.r) * (RM ? 1 : 0.06);
    g.a += (gt[3] - g.a) * (RM ? 1 : 0.06);
    fa += ((sectionIdx === 0 && !ejOn ? 1 : 0) - fa) * (RM ? 1 : 0.06);
    chg += ((sectionIdx === sectionIds.length - 1 && !ejOn && !RM ? 1 : 0) - chg) * 0.03;

    const gx = g.x * W;
    const gy = g.y * H;
    const Rb = (mob ? W : Math.min(W, H)) * g.r;
    const R = Rb * easeOut(clamp((t - 2.4) / 2.2));
    const ef = 1 - clamp((ej - 0.6) / 0.4);

    if (focusAngle !== null && now < focusUntil && chg < 0.05 && !ejOn) {
      const d = Math.atan2(Math.sin(focusAngle - rot), Math.cos(focusAngle - rot));
      rot += d * (RM ? 1 : 0.06);
    } else if (!RM) {
      rot += (0.05 + chg * 2.2 + ej * ej * 16) * dt;
    }

    tilt += (0.35 + (RM ? 0 : my * 0.25) - tilt) * (RM ? 1 : 0.05);
    const cc = Math.cos(rot), ss = Math.sin(rot), ct2 = Math.cos(tilt), st2 = Math.sin(tilt);
    const pr = (x, y, z) => {
      const x1 = x * cc + z * ss;
      const z1 = -x * ss + z * cc;
      return [x1, y * ct2 - z1 * st2, y * st2 + z1 * ct2];
    };

    if (R > 1 && g.a * ef > 0.01) {
      cx.globalAlpha = g.a * ef;
      let gr = cx.createRadialGradient(gx - R * 0.3, gy - R * 0.35, R * 0.1, gx, gy, R);
      gr.addColorStop(0, rgbaStr(palette.surface, 0.6));
      gr.addColorStop(1, rgbaStr(palette.bg, 0.92));
      cx.fillStyle = gr;
      cx.beginPath();
      cx.arc(gx, gy, R, 0, TP);
      cx.fill();

      const gl = clamp((t - 4.2) / 1.5);
      gr = cx.createRadialGradient(gx, gy, R * 0.94, gx, gy, R * 1.42);
      gr.addColorStop(0, rgbaStr(palette.halo, 0.3 * gl));
      gr.addColorStop(1, rgbaStr(palette.halo, 0));
      cx.fillStyle = gr;
      cx.beginPath();
      cx.arc(gx, gy, R * 1.42, 0, TP);
      cx.fill();

      cx.strokeStyle = rgbaStr(palette.halo, 0.35 * gl);
      cx.lineWidth = 1;
      cx.beginPath();
      cx.arc(gx, gy, R, 0, TP);
      cx.stroke();

      const A = (t - 2.5) / 2.2;
      const PAL = mode === 'dev' ? [palette.fg, palette.accent, palette.sage] : [palette.accent, palette.sage, palette.sage];
      const ds = Math.max(0.8, R / 260);

      for (const p of points) {
        const e = easeOut(clamp((A - p.d) / 0.5));
        if (e <= 0) continue;
        const f = 1 - e;
        const q = ej * ej;
        const fx = f + q * 3;
        const k5 = 1 + q * 5;
        const v = pr(p.x * k5 + p.ox * fx, p.y * k5 + p.oy * fx, p.z * k5 + p.oz * fx);
        const fz = v[2] > 0;
        cx.globalAlpha = g.a * (fz ? (p.l ? 0.95 : 0.3) : 0.1) * ef;
        cx.fillStyle = rgbaStr(e < 0.97 ? palette.fg : p.l ? PAL[p.t] : palette.sage, 1);
        cx.beginPath();
        cx.arc(gx + v[0] * R, gy - v[1] * R, (p.l ? 1.7 : 1) * (fz ? 1 : 0.7) * ds, 0, TP);
        cx.fill();
      }

      // Migration arcs
      cx.globalAlpha = g.a * ef;
      if (t > 4.2 && countryVecs.length > 1) {
        cx.lineWidth = 1.6;
        ARC.forEach(([ia, ib], i) => {
          if (ia >= countryVecs.length || ib >= countryVecs.length) return;
          const a = countryVecs[ia];
          const b = countryVecs[ib];
          const h = (t * 0.32 + i * 0.37) % 1.5;
          const h0 = Math.max(0, h - 0.45);
          const h1 = Math.min(1, h);
          const w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
          const sw = Math.sin(w) || 1;
          cx.strokeStyle = rgbaStr(palette.fg, 0.75);
          cx.beginPath();
          let started = false;
          for (let u = h0; u <= h1; u += 0.02) {
            const k1 = Math.sin((1 - u) * w) / sw;
            const k2 = Math.sin(u * w) / sw;
            const l = (1 + 0.22 * Math.sin(Math.PI * u)) * (1 + ej * ej * 8);
            const v = pr((a[0] * k1 + b[0] * k2) * l, (a[1] * k1 + b[1] * k2) * l, (a[2] * k1 + b[2] * k2) * l);
            if (v[2] < 0) { started = false; continue; }
            const X = gx + v[0] * R, Y = gy - v[1] * R;
            if (started) cx.lineTo(X, Y); else cx.moveTo(X, Y);
            started = true;
          }
          cx.stroke();
        });
      }

      // Country pins
      countries.forEach((c, i) => {
        const v = pr(...ll(c.lat, c.lng, 1 + ej * ej * 9 + chg * 0.12 * Math.sin(t * 3 + i)));
        if (v[2] <= 0) return;
        const X = gx + v[0] * R;
        const Y = gy - v[1] * R;
        const isSel = i === selectedIdx;
        const ph = (t * 0.7 + i * 0.3) % 1;
        cx.strokeStyle = rgbaStr(palette.accent, (1 - ph) * 0.7);
        cx.beginPath();
        cx.arc(X, Y, 3 + ph * (isSel ? 26 : 16) * ds, 0, TP);
        cx.stroke();
        cx.fillStyle = rgbaStr(isSel ? palette.fg : palette.accent, 1);
        cx.beginPath();
        cx.arc(X, Y, (isSel ? 4.5 : 3) * Math.max(0.8, ds), 0, TP);
        cx.fill();
      });

      // University pins
      uniPins.forEach((u) => {
        const v = pr(...ll(u.lat, u.lng, 1 + ej * ej * 9));
        if (v[2] > 0) {
          cx.fillStyle = rgbaStr(palette.fg, 0.9);
          cx.fillRect(gx + v[0] * R - 1.5, gy - v[1] * R - 1.5, 3, 3);
        }
      });

      // LAT / LNG reticle on the first (hero) section
      if (fa > 0.02) {
        const q = R * 1.2;
        const L = 20;
        const a = fa * gl * 0.55 * g.a;
        cx.strokeStyle = rgbaStr(palette.accent, a);
        cx.lineWidth = 1.2;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          cx.beginPath();
          cx.moveTo(gx + sx * q, gy + sy * q - sy * L);
          cx.lineTo(gx + sx * q, gy + sy * q);
          cx.lineTo(gx + sx * q - sx * L, gy + sy * q);
          cx.stroke();
        });
        cx.fillStyle = rgbaStr(palette.accent, a + 0.1 * fa);
        cx.font = '12px "JetBrains Mono", monospace';
        const lg = (((-rot / RD) % 360) + 540) % 360 - 180;
        cx.fillText(`LAT ${(tilt / RD).toFixed(1)}  LNG ${lg.toFixed(1)}`, gx - q, gy + q + 26);
      }
    }

    // Space-eject flash + completion
    if (ej > 0.72) {
      const fg = cx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
      fg.addColorStop(0, rgbaStr(palette.fg, 1));
      fg.addColorStop(1, rgbaStr(palette.accent, 1));
      cx.globalAlpha = Math.sin(clamp((ej - 0.72) / 0.28) * Math.PI) * 0.9;
      cx.fillStyle = fg;
      cx.fillRect(0, 0, W, H);
    }
    if (ejOn && ej >= 1 && !ejectNotified) {
      ejectNotified = true;
      options.onEjectComplete?.();
    }

    cx.globalAlpha = 1;
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  return {
    syncTheme,
    setData({ countries: cList = [], universities: uList = [], mode: nextMode }) {
      if (nextMode) mode = nextMode;
      countries = cList.slice(0, 7);
      countryVecs = countries.map((c) => ll(c.lat, c.lng));
      uniPins = uList.slice(0, 60);
    },
    focusCountry(index, lng) {
      selectedIdx = index;
      focusAngle = -lng * RD;
      focusUntil = performance.now() + 3200;
    },
    triggerEject() {
      if (RM) {
        options.onEjectComplete?.();
        return;
      }
      ejOn = true;
      ejectNotified = false;
    },
    resetEject() {
      ejOn = false;
      ejectNotified = false;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
    },
  };
}
