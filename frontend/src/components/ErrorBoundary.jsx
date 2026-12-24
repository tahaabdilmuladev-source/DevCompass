import React from 'react';
import { Link } from 'react-router-dom';
import { Globe2, RotateCcw } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

/**
 * Last-resort render guard: a crashed subtree shows a token-styled recovery
 * screen instead of a blank page. Route boundaries keep the router alive so
 * the user can navigate away.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('DevCompass render error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="nf-shell">
        <div className="nf-theme"><ThemeToggle /></div>
        <div className="nf-card" role="alert">
          <span className="nf-mark"><Globe2 size={26} /></span>
          <p className="nf-code mono">500</p>
          <h1>Something went wrong.</h1>
          <p>The map hit an unexpected snag. Your data is safe — try reloading or head back.</p>
          <button type="button" className="nf-btn" onClick={() => window.location.reload()}>
            <RotateCcw size={15} /> Reload
          </button>{' '}
          <Link to="/" className="nf-btn nf-btn-ghost">Back to DevCompass</Link>
        </div>
      </div>
    );
  }
}
