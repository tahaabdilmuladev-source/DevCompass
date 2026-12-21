import { useEffect, useMemo, useState } from 'react';
import { parseCssColor } from '../globe/arrivalGlobe';

// Single palette authority: reads the --dc-* tokens owned by styles/tokens.css
// (imported globally in main.jsx) and re-reads them whenever data-theme or
// data-palette flips, so every consumer — arrivalGlobe, DottedGlobe, CSS —
// stays in sync on / and /dashboard.

const toHex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const toInt = (hex) => (hex ? parseInt(hex.slice(1), 16) : 0);

const readVar = (name) => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return null;
  const rgb = parseCssColor(raw);
  return rgb ? toHex(rgb) : null;
};

function readTheme() {
  const accent = readVar('--dc-accent') || '#B8AFCC';
  const accent2 = readVar('--dc-accent-2') || readVar('--dc-sage') || '#6B5F84';
  const dot = readVar('--dc-sage') || '#6B5F84';
  const bg = readVar('--dc-bg') || '#0D0B14';
  const deep = readVar('--dc-deep') || '#1E1829';
  const surface = readVar('--dc-surface') || '#3B2070';
  const deepRgb = parseCssColor(getComputedStyle(document.documentElement).getPropertyValue('--dc-deep')) || [30, 24, 41];
  const surfaceRgb = parseCssColor(getComputedStyle(document.documentElement).getPropertyValue('--dc-surface')) || [59, 32, 112];
  // Muted landmass fill: ~55% toward --dc-surface so every country reads
  // against the --dc-deep sphere in any theme.
  const landRgb = [
    Math.round(deepRgb[0] + (surfaceRgb[0] - deepRgb[0]) * 0.72),
    Math.round(deepRgb[1] + (surfaceRgb[1] - deepRgb[1]) * 0.72),
    Math.round(deepRgb[2] + (surfaceRgb[2] - deepRgb[2]) * 0.72),
  ];

  return {
    accent, accent2, dot, bg, deep, surface,
    accentInt: toInt(accent),
    deepInt: toInt(deep) || 0x1e1829,
    bgInt: toInt(bg) || 0x0d0b14,
    deepRgb,
    surfaceRgb,
    landRgb,
    capRgba: `rgba(${deepRgb[0]},${deepRgb[1]},${deepRgb[2]},0.9)`,
    landRgba: `rgba(${landRgb[0]},${landRgb[1]},${landRgb[2]},0.95)`,
  };
}

export function useDcTheme() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const mo = new MutationObserver(() => setTick((t) => t + 1));
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-palette'],
    });
    return () => mo.disconnect();
  }, []);

  // Stable identity between theme mutations — safe as a memo dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(readTheme, [tick]);
}
