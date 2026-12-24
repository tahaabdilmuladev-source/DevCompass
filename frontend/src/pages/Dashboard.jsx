import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { getDevCompassRankings, getUniversities, getMe, getTargets, deleteTarget, isAuthenticated, logout, updatePreferences, analyzeWithAI, getAiRecommendations, getLandingStats, getDataSource } from '../services/api';
import { loadPreferences } from '../utils/matching';
import { fmtNum, fmtUSD, fmtTuition } from '../utils/format';
import AiAnalysis from '../components/AiAnalysis';
import AiMatches from '../components/AiMatches';
import CalibrationModal from '../components/CalibrationModal';
import ThemeToggle from '../components/ThemeToggle';
import { Globe2, Users, DollarSign, Activity, GraduationCap, Bookmark, SlidersHorizontal, Sparkles, Home, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ProfileMenu from '../components/ProfileMenu';

// Lazy-load the WebGL globe (same chunk as the landing page)
const DottedGlobe = lazy(() => import('../components/DottedGlobe'));
// Lazy-load recharts so the charting lib stays out of the initial bundle
const SalaryScatter = lazy(() => import('../components/SalaryScatter'));

const personaLabel = (p) => (p === 'student' ? 'Student' : 'Developer');
const allInCost = (c) => (Number(c?.avg_tuition_usd) || 0) + (Number(c?.avg_student_rent_usd) || 0) * 12;

export default function Dashboard() {
  const [rankings, setRankings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [persona, setPersona] = useState(localStorage.getItem('devcompass_persona') || 'developer');
  const [user, setUser] = useState(null);
  const [targets, setTargets] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [prefs, setPrefs] = useState(() => loadPreferences());
  const [aiPanel, setAiPanel] = useState(null); // { title, loading, result }
  const [aiMatches, setAiMatches] = useState(null); // { loading, result }
  const [calOpen, setCalOpen] = useState(false);
  const [dataSource, setDataSource] = useState({ rankings: 'unknown', universities: 'unknown' });
  const [recordCount, setRecordCount] = useState(0);
  const globeComp = useRef(null);
  const matchroomRef = useRef(null);
  const aiPanelRef = useRef(null);
  const navigate = useNavigate();

  const isStudent = persona === 'student';
  // Honest-data badge: visible whenever either feed fell back to the bundled sample set.
  const sampleMode = dataSource.rankings === 'sample' || dataSource.universities === 'sample';

  const runAiMatch = () => {
    setAiMatches({ loading: true, result: null });
    getAiRecommendations({
      persona,
      preferences: loadPreferences() || undefined,
    }).then((result) => setAiMatches({ loading: false, result }))
      .catch(() => setAiMatches({ loading: false, result: null }));
  };

  // Accepts either a saved-target row or a raw country/ranking record.
  const runAiAnalysis = (t) => {
    if (!t) return;
    const looksLikeUniversity = t.tuition_usd != null || t.rent_usd != null || t.item_id != null;
    const countryName = t.country || t.name || 'Unknown';
    const university = looksLikeUniversity ? {
      id: t.item_id ?? t.id,
      name: t.name,
      city: t.city,
      country: t.country,
      tuition_usd: t.tuition_usd,
      rent_usd: t.rent_usd,
      language: t.language,
      scholarship: t.scholarship,
      website_url: t.website_url,
      lat: t.lat,
      lng: t.lng,
    } : null;
    const metrics = {
      avg_salary_usd: t.avg_salary_usd,
      cost_of_living_index: t.cost_of_living_index,
      dev_purchasing_power_score: t.dev_purchasing_power_score,
      developer_count: t.developer_count,
      // University pins carry tuition_usd/rent_usd — feed them as the cost
      // metrics so the advisor never sees a $0 all-in figure.
      avg_tuition_usd: t.avg_tuition_usd ?? university?.tuition_usd,
      avg_student_rent_usd: t.avg_student_rent_usd ?? university?.rent_usd,
    };
    setAiPanel({ title: university?.name || t.name || countryName, loading: true, result: null });
    setTimeout(() => aiPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    analyzeWithAI({
      country: countryName,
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

  useEffect(() => {
    getDevCompassRankings()
      .then(data => {
        setRankings(Array.isArray(data) ? data : []);
        setDataSource(getDataSource());
        setLoading(false);
      })
      .catch(() => setLoading(false));

    getUniversities()
      .then((u) => {
        setUniversities(Array.isArray(u) ? u : []);
        setDataSource(getDataSource());
      })
      .catch(() => setUniversities([]));

    // Live record total for the developer stat card — '—' until /api/landing answers.
    getLandingStats()
      .then((d) => { if (d.records > 0) setRecordCount(d.records); })
      .catch(() => {});

    if (isAuthenticated()) {
      getMe().then((u) => {
        if (u) {
          setUser(u);
          if (u.persona) {
            setPersona(u.persona);
            localStorage.setItem('devcompass_persona', u.persona);
          }
        }
      });
      getTargets()
        .then((list) => setTargets(list.map((t) => ({
          // payload fields flattened for display, but the DB row id is
          // preserved — payload.id (e.g. 'u04') is kept separately.
          ...(t.payload || {}),
          item_id: t.payload?.id,
          id: t.id,
          target_type: t.target_type,
          target_key: t.target_key,
        }))))
        .catch(() => setTargets([]));
    }
  }, []);

  const removeTarget = (t) => {
    setTargets((prev) => prev.filter((x) => x.id !== t.id));
    try {
      const raw = localStorage.getItem('devcompass_saved_targets');
      const list = raw ? JSON.parse(raw) : [];
      localStorage.setItem('devcompass_saved_targets', JSON.stringify(list.filter((x) => x.id !== (t.item_id ?? t.id))));
    } catch { /* storage unavailable */ }
    if (isAuthenticated() && t.id != null) deleteTarget(t.id).catch(() => {});
  };

  const handleLogout = async () => {
    await logout();
    localStorage.removeItem('devcompass_persona');
    navigate('/');
  };

  // Role is locked to the signed-in user's persona — no casual switching here.
  const openCalibration = () => setCalOpen(true);

  // Scroll-spy for the mobile section bar — sections mount after loading.
  const [activeSection, setActiveSection] = useState('overview');
  useEffect(() => {
    if (loading) return undefined;
    const ids = ['overview', 'matchroom', 'targets', 'leaderboard'];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [loading]);

  const handleCalibrationApply = (nextPrefs) => {
    setPrefs(nextPrefs);
    // persona stays locked to the account role; only calibration prefs update
    if (isAuthenticated()) {
      updatePreferences({ calibration_prefs: nextPrefs }).catch(() => {});
    }
    setTimeout(runAiMatch, 400);
  };

  // Role-aware focus: students → university pin, developers → country drawer
  const focusMatch = (m) => {
    if (!m) return;
    matchroomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (persona === 'student' && globeComp.current?.focusUniversity?.(m.id)) return;
    globeComp.current?.focusCountry?.(m.country || m.name);
  };

  // Persona-aware headline stats
  const topSalaryCountry = rankings.reduce(
    (best, c) => ((c.avg_salary_usd || 0) > (best?.avg_salary_usd || 0) ? c : best),
    null,
  );
  // "Lowest Avg Tuition" is its own metric — sorting by all-in cost and
  // reading tuition off the winner conflates two different rankings.
  const lowestTuitionCountry = rankings
    .filter((c) => c.avg_tuition_usd > 0)
    .sort((a, b) => a.avg_tuition_usd - b.avg_tuition_usd)[0] || null;
  // Countries whose average tuition is genuinely $0 (free) — the paid-only
  // minimum above would otherwise look like it contradicts "Free" rows.
  const freeTuitionCount = rankings.filter((c) => Number(c.avg_tuition_usd) === 0).length;

  // Leaderboard rows: developers → purchasing power, students → affordability
  const leaderboard = isStudent
    ? [...rankings]
        .filter((c) => c.avg_tuition_usd || c.avg_student_rent_usd)
        .sort((a, b) => allInCost(a) - allInCost(b))
        .slice(0, 15)
    : [...rankings]
        .sort((a, b) => (b.dev_purchasing_power_score || 0) - (a.dev_purchasing_power_score || 0))
        .slice(0, 15);

  return (
    <div className="dash-shell">

      {/* Top Navigation */}
      <nav className="dash-nav">
        <div className="dash-nav-inner">
          <button className="brand" onClick={() => navigate('/')}>
            <span className="brand-mark"><Globe2 size={18} /></span>
            <span className="brand-name">DevCompass</span>
          </button>

          <div className="dash-nav-actions">
            {/* Locked role badge — persona comes from the account, not a toggle */}
            <span className={`dash-mode-badge ${persona}`}>
              <span className="dash-mode-dot" />
              {personaLabel(persona)} Mode
            </span>
            {sampleMode && (
              <span className="dash-data-badge" title="The backend API was unreachable — bundled sample data is shown.">
                Sample data · Offline
              </span>
            )}
            <ThemeToggle />
            <button onClick={runAiMatch} className="dash-btn dash-btn-ai">
              <Sparkles size={14} /> AI Match Me
            </button>
            <ProfileMenu
              name={user?.name}
              roleLabel={`${personaLabel(persona)} account`}
              onSettings={openCalibration}
              onLogout={handleLogout}
            />
          </div>
        </div>
      </nav>

      <main className="dash-main">
        {loading ? (
          <div className="dash-loading">
            <span className="dash-spinner" />
            <p>Loading your dashboard…</p>
          </div>
        ) : (
          <div className="dash-stack">

            {/* Quick Stats Row — persona-aware */}
            <div className="dash-stats" id="overview">
              <div className="dash-stat">
                <div className="dash-stat-head">
                  <span className="dash-stat-icon blue">{isStudent ? <GraduationCap size={20} /> : <Users size={20} />}</span>
                  <h3>{isStudent ? 'Tracked Universities' : 'Analyzed Developers'}</h3>
                </div>
                <p className="dash-stat-value">{isStudent ? fmtNum(universities.length) : (recordCount > 0 ? fmtNum(recordCount) : '—')}</p>
              </div>

              <div className="dash-stat">
                <div className="dash-stat-head">
                  <span className="dash-stat-icon emerald"><Activity size={20} /></span>
                  <h3>Tracked Regions</h3>
                </div>
                <p className="dash-stat-value">{rankings.length}</p>
              </div>

              <div className="dash-stat">
                <div className="dash-stat-head">
                  <span className="dash-stat-icon amber"><DollarSign size={20} /></span>
                  <h3>{isStudent ? 'Lowest paid tuition' : 'Top Average Salary'}</h3>
                </div>
                <p className="dash-stat-value">
                  {isStudent ? fmtTuition(lowestTuitionCountry?.avg_tuition_usd) : fmtUSD(topSalaryCountry?.avg_salary_usd)}
                </p>
                <p className="dash-stat-sub">
                  {isStudent
                    ? `${lowestTuitionCountry?.name || '—'}${freeTuitionCount ? ` · Free in ${freeTuitionCount} ${freeTuitionCount === 1 ? 'country' : 'countries'}` : ''}`
                    : (topSalaryCountry?.name || '—')}
                </p>
              </div>
            </div>

            {/* Salary vs Cost of Living — live rankings scatter (developer only) */}
            {!isStudent && (
            <section className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Salary vs Cost of Living</h2>
                  <p>Each bubble is a tracked country — size = verified developers, color = purchasing power score</p>
                </div>
              </div>
              <div className="salary-chart">
                <Suspense fallback={<div className="orb-loader"><Activity size={40} /><span>Loading chart</span></div>}>
                  <SalaryScatter countries={rankings} />
                </Suspense>
              </div>
            </section>
            )}

            {/* AI Matchroom — the single 3D map, locked to account role */}
            <section ref={matchroomRef} id="matchroom" className="dash-card">
              <div className="dash-card-head dash-card-head-split">
                <div>
                  <h2>AI Matchroom</h2>
                  <p>
                    {isStudent ? 'University matches for your profile' : 'Country matches for your profile'}
                  </p>
                </div>
                <button onClick={openCalibration} className="dash-btn dash-btn-primary">
                  <SlidersHorizontal size={14} /> Calibrate preferences
                </button>
              </div>
              <div className="matchroom-grid">
                <div className="matchroom-globe">
                  <Suspense fallback={<div className="orb-loader"><Globe2 size={64} /><span>Loading globe</span></div>}>
                    <DottedGlobe
                      ref={globeComp}
                      rankings={rankings}
                      universities={universities}
                      persona={persona}
                      preferences={prefs}
                    />
                  </Suspense>
                </div>
                <div className="matchroom-side">
                  {aiMatches ? (
                    <AiMatches
                      loading={aiMatches.loading}
                      result={aiMatches.result}
                      onClose={() => setAiMatches(null)}
                      onFocus={focusMatch}
                    />
                  ) : (
                    <div className="matchroom-empty">
                      <Sparkles size={22} />
                      <p>Calibrate your preferences above, then run AI matching to see your top 3 matches here.</p>
                      <button onClick={runAiMatch} className="matchroom-cta"><Sparkles size={14} /> Get AI matches</button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Saved Targets */}
            <section id="targets" className="dash-card">
              <div className="dash-card-head dash-card-head-icon">
                <div className="dash-card-head-icon">
                  <Bookmark size={18} className="dash-head-icon pink" />
                  <div>
                    <h2>Saved Targets</h2>
                    <p>{user ? 'Synced to your account' : 'Stored locally — sign in to sync'}</p>
                  </div>
                </div>
              </div>
              {targets.length === 0 ? (
                <p className="dash-empty">No saved targets yet. Open the globe on the home page and save a university.</p>
              ) : (
                <ul className="dash-target-list">
                  {targets.map((t, i) => (
                    <li key={t.id ?? t.target_key ?? i} className="dash-target-row">
                      <div className="dash-target-info">
                        <span className="dash-target-name">{t.name || t.target_key}</span>
                        <span className="dash-target-meta">
                          {t.target_type || 'university'}{t.city ? ` · ${t.city}, ${t.country}` : ''}
                        </span>
                      </div>
                      <div className="dash-target-side">
                        {t.tuition_usd != null && (
                          <span className="dash-target-price">{fmtTuition(t.tuition_usd)}{Number(t.tuition_usd) > 0 ? '/yr' : ''}</span>
                        )}
                        <button
                          onClick={() => runAiAnalysis(t)}
                          className="dash-link"
                        >
                          Analyze →
                        </button>
                        <button
                          onClick={() => removeTarget(t)}
                          className="dash-link dash-remove"
                          aria-label={`Remove ${t.name || t.target_key}`}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div ref={aiPanelRef} className="dash-targets-ai">
                {aiPanel && (
                  <AiAnalysis
                    title={aiPanel.title}
                    loading={aiPanel.loading}
                    result={aiPanel.result}
                    onClose={() => setAiPanel(null)}
                  />
                )}
              </div>
            </section>

            {/* Leaderboard — persona-aware */}
            <section id="leaderboard" className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>{isStudent ? 'Affordable Hubs' : 'Global Leaderboard'}</h2>
                  <p>{isStudent ? 'Ranked by all-in annual cost (tuition + 12× rent)' : 'Ranked by DevCompass purchasing power'}</p>
                </div>
              </div>
              <div className="dash-table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Rank &amp; Country</th>
                      {isStudent ? (
                        <>
                          <th>Avg Tuition</th>
                          <th>Monthly Rent</th>
                          <th>All-in /yr</th>
                        </>
                      ) : (
                        <>
                          <th>Developers</th>
                          <th>Average Salary</th>
                          <th>CoL Index</th>
                          <th>Score</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((country, index) => (
                      <tr key={country.id ?? country.name}>
                        <td className="dash-rank-cell">
                          <span className={`dash-rank ${index < 3 ? 'top' : ''}`}>#{index + 1}</span>
                          <button
                            type="button"
                            className="dash-country-btn"
                            onClick={() => runAiAnalysis(country)}
                            aria-label={`Analyze ${country.name} with AI`}
                          >
                            {country.name}
                          </button>
                        </td>
                        {isStudent ? (
                          <>
                            <td>{fmtTuition(country.avg_tuition_usd)}</td>
                            <td>{fmtUSD(country.avg_student_rent_usd)}</td>
                            <td className="dash-score-cell">{fmtUSD(allInCost(country))}</td>
                          </>
                        ) : (
                          <>
                            <td>{fmtNum(country.developer_count)}</td>
                            <td className="green">{fmtUSD(country.avg_salary_usd)}</td>
                            <td>{country.cost_of_living_index}</td>
                            <td className="dash-score-cell">{Math.round(country.dev_purchasing_power_score ?? 0)}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

          </div>
        )}
      </main>

      {/* Mobile section bar — hidden on desktop via CSS */}
      <nav className="dash-mobile-nav" aria-label="Workspace sections">
        {[
          { id: 'overview', label: 'Overview', Icon: Home },
          { id: 'matchroom', label: 'Matchroom', Icon: Globe2 },
          { id: 'targets', label: 'Targets', Icon: Bookmark },
          { id: 'leaderboard', label: 'Leaderboard', Icon: Trophy },
        ].map(({ id, label, Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            className={activeSection === id ? 'active' : undefined}
            aria-current={activeSection === id ? 'page' : undefined}
          >
            <Icon size={17} />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <CalibrationModal
        open={calOpen}
        onClose={() => setCalOpen(false)}
        onApply={handleCalibrationApply}
        initialPersona={persona}
        lockPersona
      />
    </div>
  );
}
