import React from 'react';
import { X, Sparkles, Globe2 } from 'lucide-react';

/**
 * Top-3 AI match card. `onFocus(match)` flies the globe to the match.
 */
export default function AiMatches({ loading, result, onClose, onFocus }) {
  return (
    <aside className="ai-panel ai-matches">
      <div className="ai-panel-head">
        <div>
          <span className="ai-panel-kicker"><Sparkles size={11} /> AI MATCHMAKER</span>
          <h4>{result?.headline || 'Finding your best matches…'}</h4>
        </div>
        {onClose && (
          <button className="drawer-close" onClick={onClose} aria-label="Close matches"><X size={15} /></button>
        )}
      </div>

      {loading ? (
        <div className="ai-skeleton" aria-label="Matching">
          <span /><span /><span /><span />
        </div>
      ) : result?.matches?.length ? (
        <div className="ai-matches-list">
          {result.matches.map((m, i) => (
            <div className="match-item" key={m.id ?? m.name ?? i}>
              <div className="match-item-head">
                <span className={`match-score ${m.match_score >= 85 ? 'high' : m.match_score >= 70 ? 'mid' : 'low'}`}>
                  {Math.round(m.match_score)}%
                </span>
                <div className="match-item-title">
                  <strong>{m.name}</strong>
                  <span>{m.country}</span>
                </div>
                <span className="ai-source mono">#{i + 1}</span>
              </div>
              {m.reason && <p className="match-reason">{m.reason}</p>}
              <div className="match-item-actions">
                {m.website_url && (
                  <a className="match-link" href={m.website_url} target="_blank" rel="noopener noreferrer">
                    Official Website ↗
                  </a>
                )}
                <button className="match-focus" onClick={() => onFocus?.(m)}>
                  <Globe2 size={12} /> Focus on Map
                </button>
              </div>
            </div>
          ))}
          <span className="ai-source mono match-source">{result.source === 'gemini' ? `Gemini · ${result.model || ''}` : 'Data Analysis'}</span>
        </div>
      ) : (
        <p className="ai-summary">No matches available right now — try adjusting your calibration.</p>
      )}
    </aside>
  );
}
