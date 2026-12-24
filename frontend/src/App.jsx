import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Landing from './pages/Landing';
import Admin from './pages/Admin';
import Info from './pages/Info';
import NotFound from './pages/NotFound';
import ErrorBoundary from './components/ErrorBoundary';
import { getStoredUser, isAuthenticated } from './services/api';

function RequireAuth({ children }) {
  return isAuthenticated() ? children : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }) {
  // Cosmetic guard only — /api/admin/* enforces auth:sanctum + is_admin server-side.
  return isAuthenticated() && getStoredUser()?.is_admin ? children : <Navigate to="/dashboard" replace />;
}

function RedirectIfAuthed({ children }) {
  return isAuthenticated() ? <Navigate to="/dashboard" replace /> : children;
}

function App() {
  return (
    <Router>
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<RedirectIfAuthed><Auth /></RedirectIfAuthed>} />

        {/* The main application — Sanctum session required */}
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />

        {/* Public info stubs */}
        <Route path="/about" element={<Info kind="about" />} />
        <Route path="/contact" element={<Info kind="contact" />} />
        <Route path="/privacy" element={<Info kind="privacy" />} />
        <Route path="/terms" element={<Info kind="terms" />} />

        {/* 404 fallback */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      </ErrorBoundary>
    </Router>
  );
}

export default App;