import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Code2, Eye, EyeOff } from 'lucide-react';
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

  const showLogin = () => { setIsLogin(true); setError(''); };
  const showRegister = () => { setIsLogin(false); setError(''); };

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

  const emailField = (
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
  );

  const passwordField = (autoComplete) => (
    <label className="auth-field">
      <span>Password</span>
      <span className="auth-pass">
        <input
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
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
  );

  return (
    <div className="auth-shell">
      <div className="auth-theme-corner"><ThemeToggle /></div>

      <div className={`card auth-card ${isLogin ? 'login' : ''}`}>
        <div className="card-bg" aria-hidden="true" />

        <section className="hero register" aria-hidden={isLogin}>
          <h2>Welcome back</h2>
          <p>Sign in to pick up your calibrated matches, saved targets, and salary-vs-cost scatter.</p>
          <button type="button" className="switch-btn" onClick={showLogin}>LOGIN</button>
        </section>

        <form className="form register" onSubmit={handleSubmit} aria-hidden={isLogin}>
          <h2 className="form-title">Sign Up</h2>

          {/* Persona Selection (register only — account-authoritative) */}
          <div className="auth-persona" role="group" aria-label="I am a">
            <button
              type="button"
              className={persona === 'developer' ? 'active dev' : ''}
              aria-pressed={persona === 'developer'}
              onClick={() => setPersona('developer')}
            >
              <Code2 size={16} />
              <span>Developer</span>
            </button>
            <button
              type="button"
              className={persona === 'student' ? 'active stu' : ''}
              aria-pressed={persona === 'student'}
              onClick={() => setPersona('student')}
            >
              <GraduationCap size={16} />
              <span>Student</span>
            </button>
          </div>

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

          {emailField}
          {passwordField('new-password')}
          {error && <p className="auth-error">{error}</p>}

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? 'Please wait…' : 'SIGN UP'}
          </button>
          <button type="button" className="auth-switch" onClick={showLogin}>
            Already have an account? Sign in
          </button>
        </form>

        <section className="hero login" aria-hidden={!isLogin}>
          <h2>Start your journey</h2>
          <p>Calibrate once, then let DevCompass rank 77 countries and 24 universities by salary, tuition, and purchasing power.</p>
          <button type="button" className="switch-btn" onClick={showRegister}>SIGN UP</button>
        </section>

        <form className="form login" onSubmit={handleSubmit} aria-hidden={!isLogin}>
          <h2 className="form-title">Login</h2>

          {emailField}
          {passwordField('current-password')}
          {error && <p className="auth-error">{error}</p>}

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? 'Please wait…' : 'LOGIN'}
          </button>
          <button type="button" className="auth-switch" onClick={showRegister}>
            Don't have an account? Sign up
          </button>
        </form>
      </div>
    </div>
  );
}
