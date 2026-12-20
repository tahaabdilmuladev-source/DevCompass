import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Users, Bookmark, GraduationCap, Globe2 } from 'lucide-react';
import { getAdminStats, getStoredUser, isAuthenticated } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const user = getStoredUser();

  useEffect(() => {
    if (!isAuthenticated() || !user?.is_admin) {
      navigate('/dashboard', { replace: true });
      return;
    }
    getAdminStats().then(setStats).catch(() => setError('Forbidden — admin privileges required.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards = stats ? [
    { icon: Users, label: 'Users', value: stats.users },
    { icon: ShieldCheck, label: 'Admins', value: stats.admins },
    { icon: Bookmark, label: 'Saved Targets', value: stats.saved_targets },
    { icon: GraduationCap, label: 'Universities', value: stats.universities },
    { icon: Globe2, label: 'Countries', value: stats.countries },
  ] : [];

  return (
    <div className="dash-shell">
      <nav className="dash-nav">
        <div className="dash-nav-inner">
          <button className="brand" onClick={() => navigate('/')}>
            <span className="brand-mark"><Globe2 size={18} /></span>
            <span className="brand-name">DevCompass</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ThemeToggle />
            <button className="dash-btn-ghost" onClick={() => navigate('/dashboard')}>
              <ArrowLeft size={15} /> Back to Dashboard
            </button>
          </div>
        </div>
      </nav>
      <main className="dash-main" style={{ maxWidth: 900 }}>
        <div className="dash-stack">
          <section className="dash-card">
            <div className="dash-card-head dash-card-head-icon">
              <div className="dash-card-head-icon">
                <ShieldCheck size={18} className="dash-head-icon pink" />
                <div>
                  <h2>Admin Console</h2>
                  <p>Platform statistics — restricted to admin accounts</p>
                </div>
              </div>
            </div>
            {error ? (
              <p className="dash-empty">{error}</p>
            ) : !stats ? (
              <div className="dash-loading"><span className="dash-spinner" /><p>Loading stats…</p></div>
            ) : (
              <div className="dash-stats" style={{ padding: 20 }}>
                {cards.map(({ icon: Icon, label, value }) => (
                  <div className="dash-stat" key={label}>
                    <div className="dash-stat-head">
                      <span className="dash-stat-icon blue"><Icon size={20} /></span>
                      <h3>{label}</h3>
                    </div>
                    <p className="dash-stat-value">{value}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
