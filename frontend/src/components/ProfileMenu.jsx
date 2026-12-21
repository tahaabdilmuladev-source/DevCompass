import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Settings } from 'lucide-react';

// Consolidated account menu for the authenticated workspace header.
// Settings opens the existing calibration/preferences area; Logout runs the
// caller's logout flow (which clears the Sanctum session via api.logout()).
export default function ProfileMenu({ name, roleLabel, onSettings, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initial = (name || 'A').trim().charAt(0).toUpperCase();

  return (
    <div className="profile-menu" ref={rootRef}>
      <button
        type="button"
        className="profile-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="profile-avatar" aria-hidden="true">{initial}</span>
        <span className="profile-trigger-name">{name || 'Account'}</span>
        <ChevronDown size={14} className={open ? 'profile-caret open' : 'profile-caret'} />
      </button>

      {open && (
        <div className="profile-dropdown" role="menu">
          <div className="profile-head">
            <strong>{name || 'Account'}</strong>
            {roleLabel && <span>{roleLabel}</span>}
          </div>
          <button
            type="button"
            role="menuitem"
            className="profile-item"
            onClick={() => { setOpen(false); onSettings?.(); }}
          >
            <Settings size={15} /> Settings
          </button>
          <button
            type="button"
            role="menuitem"
            className="profile-item profile-item-danger"
            onClick={() => { setOpen(false); onLogout?.(); }}
          >
            <LogOut size={15} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
