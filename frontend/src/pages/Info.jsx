import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const COPY = {
  about: {
    title: 'About DevCompass',
    body: [
      'DevCompass turns the Stack Overflow Developer Survey, Numbeo-style cost-of-living indices, and international tuition data into a single ranking engine.',
      'Developers see purchasing-power-adjusted compensation and relocation fit. Students see tuition, rent, and affordability across 24 pinned universities.',
      'Every number on the dashboard is traceable: live API payloads are labeled, and sample fallbacks are always marked as such.',
    ],
  },
  contact: {
    title: 'Contact',
    body: [
      'Questions, data corrections, or partnership inquiries — reach the team at hello@devcompass.app.',
      'Include the country or university name and a link to the page where you spotted the issue so we can trace it back to the source dataset.',
    ],
  },
  privacy: {
    title: 'Privacy',
    body: [
      'DevCompass stores only what your account needs: your Sanctum session token, calibration preferences, and saved targets. No tracking pixels, no third-party analytics.',
      'Survey and tuition data is aggregated public data — we never store individual respondent records. You can delete your account and all saved targets at any time from the dashboard.',
    ],
  },
};

export default function Info({ kind }) {
  const { title, body } = COPY[kind] || COPY.about;
  return (
    <div className="info-shell">
      <article className="info-card">
        <Link to="/" className="info-back"><ArrowLeft size={15} /> Back to DevCompass</Link>
        <h1>{title}</h1>
        {body.map((p, i) => <p key={i}>{p}</p>)}
      </article>
    </div>
  );
}
