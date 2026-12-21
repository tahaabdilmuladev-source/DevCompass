import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { parseCssColor } from '../globe/arrivalGlobe';

// Procedural ink-bleed mask (SVG data URI) for the theme wipe — CSP-safe
// because it is consumed via CSS mask-image, never an <img> or inline script.
function buildInkSvgDataUri() {
  const sd = Math.random() * 100;
  const pts = [];
  for (let y = -20; y <= 1020; y += 12) {
    const k = y / 1000;
    const n = Math.sin(y * 0.013 + sd) * 70 + Math.sin(y * 0.041 + sd * 2) * 40 + Math.sin(y * 0.11 + sd * 3) * 20;
    const sp = (Math.random() < 0.3 ? Math.random() - 0.5 : (Math.random() - 0.5) * 0.3) * 100;
    const fg = -150 * Math.pow(Math.max(0, Math.sin(y * 0.007 + sd * 5)), 8);
    pts.push(`${Math.round(1350 + 400 * k + n + sp + fg)},${y}`);
  }
  let circles = '';
  for (let i = 0; i < 14; i++) {
    circles += `<circle cx='${(1060 + Math.random() * 240) | 0}' cy='${(Math.random() * 1000) | 0}' r='${(6 + Math.random() * 16) | 0}'/>`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3000 1000' preserveAspectRatio='none'><path d='M${pts.join('L')}L3000,1020L3000,-20Z'/>${circles}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Shared dark/light toggle — ink-bleed wipe via the View Transitions API with
// a WAAPI mask fallback, instant swap under prefers-reduced-motion, persisted
// to localStorage 'devcompass_theme' (the key theme-init.js reads pre-paint).
// useDcTheme() consumers (DottedGlobe, arrivalGlobe via onThemeChange) update
// automatically through the data-theme MutationObserver.
export default function ThemeToggle({ onThemeChange, className = '' }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  const [busy, setBusy] = useState(false);

  // Stay in sync if the theme is flipped elsewhere on the same page.
  useEffect(() => {
    const mo = new MutationObserver(() => {
      setTheme(document.documentElement.dataset.theme || 'dark');
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  const applyTheme = (t) => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('devcompass_theme', t); } catch { /* storage unavailable */ }
    setTheme(t);
    onThemeChange?.(t);
  };

  const toggle = () => {
    if (busy) return;
    const next = theme === 'light' ? 'dark' : 'light';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      applyTheme(next);
      return;
    }

    setBusy(true);
    document.documentElement.classList.add('dc-sw');
    const inkUri = buildInkSvgDataUri();
    document.documentElement.style.setProperty('--ink', inkUri);
    const finish = () => {
      setBusy(false);
      document.documentElement.classList.remove('dc-sw');
    };

    if (document.startViewTransition) {
      document.startViewTransition(() => applyTheme(next)).finished.then(finish, finish);
      return;
    }

    // Fallback Web Animations overlay using the hardened color parser
    const cs = getComputedStyle(document.documentElement);
    const rgb = parseCssColor(cs.getPropertyValue(next === 'light' ? '--dc-ink-light' : '--dc-ink-dark'));
    const ov = document.createElement('div');
    ov.className = 'dc-ink-overlay';
    ov.style.background = `rgb(${rgb.join(',')})`;
    ov.style.webkitMaskImage = inkUri;
    ov.style.maskImage = inkUri;
    ov.style.webkitMaskSize = '300% 100%';
    ov.style.maskSize = '300% 100%';
    ov.style.webkitMaskRepeat = 'no-repeat';
    ov.style.maskRepeat = 'no-repeat';
    document.body.appendChild(ov);
    const anim = ov.animate(
      [
        { maskPosition: '0% 0%', webkitMaskPosition: '0% 0%' },
        { maskPosition: '100% 0%', webkitMaskPosition: '100% 0%' },
      ],
      { duration: 850, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );
    setTimeout(() => applyTheme(next), 300);
    anim.onfinish = () => {
      ov.remove();
      finish();
    };
  };

  return (
    <button
      type="button"
      className={`dc-theme-toggle ${className}`}
      onClick={toggle}
      aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
      aria-pressed={theme === 'light'}
      title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
    >
      {theme === 'light'
        ? <Sun key="sun" size={16} className="dc-icon-swap" />
        : <Moon key="moon" size={16} className="dc-icon-swap" />}
    </button>
  );
}
