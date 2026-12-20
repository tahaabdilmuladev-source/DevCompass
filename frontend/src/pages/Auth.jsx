import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe2, GraduationCap, Code2, Eye, EyeOff } from 'lucide-react';
import { loadPreferences, savePreferences } from '../utils/matching';
import { login, register, syncLocalStateToBackend } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [persona, setPersona] = useState(loadPreferences()?.path || 'developer'); // 'developer' or 'student'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const prefs = loadPreferences();
      let user;
      if (isLogin) {
        user = await login({ email, password });
      } else {
        user = await register({
          name,
          email,
          password,
          persona,
          calibration_prefs: prefs || undefined,
        });
      }
      // Persona is account-authoritative: on login the picker is hidden, so
      // always trust the backend user record over the local picker default.
      const accountPersona = user?.persona || persona;
      const effectivePrefs = prefs ? { ...prefs, path: prefs.path || accountPersona } : null;
      if (effectivePrefs) savePreferences(effectivePrefs);
      localStorage.setItem('devcompass_persona', accountPersona);
      await syncLocalStateToBackend();
      navigate('/dashboard');
    } catch (err) {
      const msg = err?.response?.data?.message
        || err?.response?.data?.errors?.email?.[0]
        || err?.response?.data?.errors?.password?.[0]
        || err?.response?.data?.errors?.name?.[0]
        || "Can't reach the server right now. Please try again in a moment.";
      setError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-theme-corner"><ThemeToggle /></div>
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark"><Globe2 size={22} /></span>
          <div>
            <h1>DevCompass</h1>
            <p>{isLogin ? 'Sign in to your dashboard' : 'Create your account'}</p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist">
          <button type="button" className={isLogin ? 'active' : ''} onClick={() => { setIsLogin(true); setError(''); }}>
            Sign In
          </button>
          <button type="button" className={!isLogin ? 'active' : ''} onClick={() => { setIsLogin(false); setError(''); }}>
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Persona Selection (Only show on Registration) */}
          {!isLogin && (
            <div className="cal-options two auth-persona">
              <button
                type="button"
                className={`cal-option ${persona === 'developer' ? 'active dev' : ''}`}
                onClick={() => setPersona('developer')}
              >
                <Code2 size={22} />
                <strong>Developer</strong>
                <span>Relocation & purchasing power</span>
              </button>
              <button
                type="button"
                className={`cal-option ${persona === 'student' ? 'active stu' : ''}`}
                onClick={() => setPersona('student')}
              >
                <GraduationCap size={22} />
                <strong>Student</strong>
                <span>Universities & affordability</span>
              </button>
            </div>
          )}

          {!isLogin && (
            <label className="auth-field">
              <span>Full Name</span>
              <input
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="auth-input"
                placeholder="Ada Lovelace"
              />
            </label>
          )}

          <label className="auth-field">
            <span>Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
              placeholder="you@example.com"
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <span className="auth-pass">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                minLength={isLogin ? undefined : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="auth-input"
                placeholder="••••••••"
              />
              <button
                type="button"
                className="auth-pass-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>

          {error && <p className="auth-error">{error}</p>}

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? 'Please wait…' : (isLogin ? 'Sign in' : 'Create account')}
          </button>
        </form>

        <button
          className="auth-switch"
          onClick={() => { setIsLogin(!isLogin); setError(''); }}
        >
          {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
