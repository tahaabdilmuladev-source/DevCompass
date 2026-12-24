import React, { useEffect, useRef, useState } from 'react';
import { X, ArrowRight, ArrowLeft, Code2, GraduationCap, Check } from 'lucide-react';
import { savePreferences } from '../utils/matching';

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

export default function CalibrationModal({ open, onClose, onApply, initialPersona, lockPersona = false }) {
  const [step, setStep] = useState(0); // 0 = path picker (unlocked only), 1..N = persona groups
  const [draft, setDraft] = useState({ ...DEFAULT_DRAFT, path: initialPersona || 'developer' });
  const modalRef = useRef(null);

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
