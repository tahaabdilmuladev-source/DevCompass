import React, { useEffect, useRef, useState } from 'react';
import { X, ArrowRight, ArrowLeft, Code2, GraduationCap, Check, FileUp, Loader2, AlertCircle } from 'lucide-react';
import { savePreferences } from '../utils/matching';
import { parseCv } from '../services/api';

// ---------- question definitions ----------
// Each step renders one or more chip-fields. `key` is stored in the prefs object.

const STUDENT_STEPS = [
  {
    title: 'Campus vibe & field',
    fields: [
      {
        key: 'vibe', label: 'Personality & Campus Vibe',
        options: ['Research-intensive', 'Hands-on / Startup', 'Balanced & Social'],
      },
      {
        key: 'field', label: 'Target Field',
        options: ['CS / AI', 'Software Engineering', 'Data / Cyber', 'Undecided'],
      },
    ],
  },
  {
    title: 'Budget & language',
    fields: [
      {
        key: 'budgetMax', label: 'Max Annual Budget (Tuition + Rent)', numeric: true,
        options: [
          { label: '<$10k', value: 10000 },
          { label: '<$20k', value: 20000 },
          { label: '<$35k', value: 35000 },
          { label: 'No Limit', value: Infinity },
        ],
      },
      {
        key: 'langPref', label: 'Preferred Language',
        options: ['English only', 'French', 'Any'],
      },
    ],
  },
  {
    title: 'Climate & scholarships',
    fields: [
      {
        key: 'climate', label: 'Climate / Region',
        options: ['Europe', 'North America', 'Asia-Pacific', 'Anywhere'],
      },
      {
        key: 'scholarshipNeed', label: 'Scholarship Need',
        options: ['Required', 'Nice to have', 'Not needed'],
      },
    ],
  },
];

const DEVELOPER_STEPS = [
  {
    title: 'Background & stack',
    fields: [
      {
        key: 'diploma', label: 'Current Diploma / Level',
        options: ['Self-taught / Bootcamp', 'Associate / Technicien', "Bachelor's", "Master's / PhD"],
      },
      {
        key: 'stack', label: 'Primary Stack / Focus',
        options: ['Full-Stack', 'Backend / Cloud', 'AI / Data', 'Mobile / Game'],
      },
    ],
  },
  {
    title: 'Compensation & style',
    fields: [
      {
        key: 'salaryTarget', label: 'Target Annual Salary (USD)',
        options: ['$40k–$70k', '$70k–$110k', '$110k–$160k', '$160k+'],
      },
      {
        key: 'workStyle', label: 'Work Style & Personality',
        options: ['Work-Life Balance', 'High-Growth Startup', 'Big Tech / Stability', 'Remote Nomad'],
      },
    ],
  },
  {
    title: 'Region & visa',
    fields: [
      {
        key: 'region', label: 'Preferred Region',
        options: ['Europe', 'North America', 'Asia-Pacific', 'Anywhere'],
      },
      {
        key: 'visa', label: 'Visa Priority',
        options: ['Needs sponsorship', 'EU/Local passport', 'Remote only'],
      },
    ],
  },
];

const groupsFor = (path) => (path === 'student' ? STUDENT_STEPS : DEVELOPER_STEPS);

const DEFAULT_DRAFT = {
  path: 'developer',
  // student
  vibe: 'Balanced & Social',
  field: 'Undecided',
  budgetMax: Infinity,
  langPref: 'Any',
  climate: 'Anywhere',
  scholarshipNeed: 'Not needed',
  // developer
  diploma: "Bachelor's",
  stack: 'Full-Stack',
  salaryTarget: '$70k–$110k',
  workStyle: 'Work-Life Balance',
  region: 'Anywhere',
  visa: 'Needs sponsorship',
};

// Map new wizard answers onto the legacy keys consumed by applyPreferences()
const toCompatiblePrefs = (draft) => ({
  ...draft,
  path: draft.path,
  // legacy keys — keep existing matching behavior intact
  minScore: 0,
  colPreference: 'savings',
  maxTuition: draft.path === 'student' ? draft.budgetMax : Infinity,
  language: draft.path === 'student'
    ? (draft.langPref === 'English only' ? 'en' : draft.langPref === 'French' ? 'fr' : 'all')
    : 'all',
});

// Map a parsed CV profile onto the Developer wizard's chip fields. Only keys
// we can derive confidently are patched — everything else stays manual.
const cvProfileToPrefs = (profile = {}) => {
  const patch = {};

  const edu = String(profile.education_level || '').toLowerCase();
  if (edu) {
    patch.diploma = /ph|doctor/.test(edu) || /master|msc|mba/.test(edu) ? "Master's / PhD"
      : /bachelor|bsc|b\.?\s?tech|undergrad/.test(edu) ? "Bachelor's"
      : /associate|technicien/.test(edu) ? 'Associate / Technicien'
      : 'Self-taught / Bootcamp';
  }

  const stack = (profile.tech_stack || []).join(' ').toLowerCase();
  if (stack.trim()) {
    patch.stack = /ai|ml|machine|data|artificial|llm/.test(stack) ? 'AI / Data'
      : /mobile|ios|android|flutter|react native/.test(stack) ? 'Mobile / Game'
      : /cloud|devops|backend|aws|azure|gcp|docker|kubernetes|node/.test(stack) ? 'Backend / Cloud'
      : 'Full-Stack';
  }

  const years = Number(profile.years_experience);
  if (Number.isFinite(years) && profile.years_experience !== null) {
    patch.salaryTarget = years >= 8 ? '$160k+'
      : years >= 5 ? '$110k–$160k'
      : years >= 2 ? '$70k–$110k'
      : '$40k–$70k';
  }

  const regions = (profile.preferred_regions || []).join(' ').toLowerCase();
  if (/europe/.test(regions)) patch.region = 'Europe';
  else if (/north america|usa|u\.?s\.?a?|canada|united states/.test(regions)) patch.region = 'North America';
  else if (/asia|apac|japan|singapore|australia|india/.test(regions)) patch.region = 'Asia-Pacific';

  return patch;
};

const CV_MAX_BYTES = 2 * 1024 * 1024;

export default function CalibrationModal({ open, onClose, onApply, initialPersona, lockPersona = false }) {
  const [step, setStep] = useState(0); // 0 = path picker (unlocked only), 1..N = persona groups
  const [draft, setDraft] = useState({ ...DEFAULT_DRAFT, path: initialPersona || 'developer' });
  const [cvState, setCvState] = useState('idle'); // idle | parsing | done | error
  const [cvError, setCvError] = useState('');
  const [cvFallback, setCvFallback] = useState(false);
  const modalRef = useRef(null);
  const cvInputRef = useRef(null);

  // Escape dismisses; focus moves into the dialog on open so Tab order starts
  // inside the modal instead of behind the overlay.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    modalRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Locked mode (authenticated dashboard): persona comes from the account,
  // so the path picker is skipped and Step 1 of the locked role opens first.
  const path = lockPersona ? (initialPersona || draft.path) : draft.path;
  const cur = lockPersona && step === 0 ? 1 : step;

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const groups = groupsFor(path);

  const buildPrefs = (skipped = false) => {
    if (!skipped) return toCompatiblePrefs({ ...draft, path });
    return {
      path,
      minScore: 0,
      colPreference: 'savings',
      maxTuition: Infinity,
      language: 'all',
    };
  };

  const submit = (skipped = false) => {
    const prefs = skipped ? buildPrefs(true) : buildPrefs(false);
    savePreferences(prefs);
    onApply?.(prefs);
    onClose?.();
    setStep(0);
  };

  const handleCvFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      setCvState('error');
      setCvError('Please upload a PDF or DOCX file.');
      return;
    }
    if (file.size > CV_MAX_BYTES) {
      setCvState('error');
      setCvError('File is over 2 MB — please upload a smaller CV.');
      return;
    }

    setCvState('parsing');
    setCvError('');
    try {
      const profile = await parseCv(file);
      const patch = cvProfileToPrefs(profile);
      if (Object.keys(patch).length) set({ ...patch });
      setCvFallback(profile?.source === 'fallback');
      setCvState('done');
    } catch (err) {
      setCvError(err?.response?.data?.message || 'Could not parse that file — try another or fill manually.');
      setCvState('error');
    }
  };

  const skip = () => submit(true);

  const totalSteps = groups.length + (lockPersona ? 0 : 1);
  const stepTitle = cur === 0 ? 'Choose your path' : groups[cur - 1].title;

  return (
    <div className="cal-overlay" role="dialog" aria-modal="true">
      <div className="cal-modal cal-modal-wide" ref={modalRef} tabIndex={-1}>
        <button className="cal-close" onClick={skip} aria-label="Skip calibration"><X size={16} /></button>

        <div className="cal-progress">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <span key={i} className={`cal-dot ${i === (lockPersona ? cur - 1 : cur) ? 'active' : ''} ${i < (lockPersona ? cur - 1 : cur) ? 'done' : ''}`} />
          ))}
        </div>
        <span className="cal-step-label mono">STEP {(lockPersona ? cur : cur + 1)} / {totalSteps} — {stepTitle}</span>

        {cur === 0 && (
          <div className="cal-options two">
            <button
              className={`cal-option ${draft.path === 'developer' ? 'active dev' : ''}`}
              aria-pressed={draft.path === 'developer'}
              onClick={() => { set({ path: 'developer' }); setStep(0); }}
            >
              <Code2 size={26} />
              <strong>Developer</strong>
              <span>Relocation & purchasing power</span>
            </button>
            <button
              className={`cal-option ${draft.path === 'student' ? 'active stu' : ''}`}
              aria-pressed={draft.path === 'student'}
              onClick={() => { set({ path: 'student' }); setStep(0); }}
            >
              <GraduationCap size={26} />
              <strong>Student</strong>
              <span>Universities & affordability</span>
            </button>
          </div>
        )}

        {cur > 0 && (
          <div className="cal-form">
            {path === 'developer' && cur === 1 && (
              <div className="cal-cv">
                <input
                  ref={cvInputRef}
                  type="file"
                  accept=".pdf,.docx"
                  hidden
                  onChange={handleCvFile}
                />
                <button
                  type="button"
                  className="cal-cv-btn"
                  disabled={cvState === 'parsing'}
                  onClick={() => cvInputRef.current?.click()}
                >
                  {cvState === 'parsing'
                    ? <Loader2 size={15} className="spin" />
                    : <FileUp size={15} />}
                  {cvState === 'parsing' ? 'Scanning CV…' : 'Scan CV to prefill (PDF/DOCX, max 2 MB)'}
                </button>
                {cvState === 'done' && (
                  <span className="cal-cv-badge"><Check size={12} /> Filled from CV — review before matching</span>
                )}
                {cvState === 'done' && cvFallback && (
                  <span className="cal-cv-note">Parsed locally without AI — fields are best-effort.</span>
                )}
                {cvState === 'error' && (
                  <span className="cal-cv-error"><AlertCircle size={12} /> {cvError}</span>
                )}
              </div>
            )}
            {groups[cur - 1].fields.map((field) => (
              <label className="cal-field" key={field.key}>
                <span>{field.label}</span>
                <div className="cal-chips">
                  {field.options.map((opt) => {
                    const value = typeof opt === 'object' ? opt.value : opt;
                    const label = typeof opt === 'object' ? opt.label : opt;
                    const active = draft[field.key] === value;
                    return (
                      <button
                        key={label}
                        className={`chip ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => set({ [field.key]: value })}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </label>
            ))}
          </div>
        )}

        <div className="cal-actions">
          {cur > (lockPersona ? 1 : 0) && (
            <button className="cal-back" onClick={() => setStep(cur - 1)}><ArrowLeft size={14} /> Back</button>
          )}
          <button className="cal-skip" onClick={skip}>Skip for now</button>
          {cur < groups.length ? (
            <button className="cal-next" onClick={() => setStep(cur + 1)}>Continue <ArrowRight size={14} /></button>
          ) : (
            <button className="cal-next" onClick={() => submit(false)}><Check size={14} /> Apply Match</button>
          )}
        </div>
      </div>
    </div>
  );
}
