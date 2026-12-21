import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowRight } from 'lucide-react';
import { isAuthenticated } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';

export default function NotFound() {
  const home = isAuthenticated() ? '/dashboard' : '/';
  return (
    <div className="nf-shell">
      <div className="nf-theme"><ThemeToggle /></div>
      <div className="nf-card">
        <span className="nf-mark"><Compass size={26} /></span>
        <p className="nf-code mono">404</p>
        <h1>Off the map.</h1>
        <p>This coordinate doesn't exist in our dataset — but your next destination might.</p>
        <Link to={home} className="nf-btn">
          {isAuthenticated() ? 'Back to Dashboard' : 'Back to DevCompass'} <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}
