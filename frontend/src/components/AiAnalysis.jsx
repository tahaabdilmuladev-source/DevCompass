import React from 'react';
import { X, Sparkles } from 'lucide-react';

const VERDICT_CLASS = {
  'Strong Match': 'strong',
  'Balanced': 'balanced',
  'Watch Cost': 'watch',
};

/**
 * Structured AI-analysis card. Used as an overlay inside DottedGlobe
 * (.ai-panel-overlay positions it) and inline on the Dashboard.
 */
export default function AiAnalysis({ title, loading, result, onClose, overlay = false }) {
  return (
    <aside className={`ai-panel ${overlay ? 'ai-panel-overlay' : ''}`}>
      <div className="ai-panel-head">
        <div>
          <span className="ai-panel-kicker"><Sparkles size={11} /> AI ADVISOR</span>
          <h4>{title}</h4>
        </div>
        {onClose && (
          <button className="drawer-close" onClick={onClose} aria-label="Close analysis"><X size={15} /></button>
        )}
      </div>

      {loading ? (
        <div className="ai-skeleton" aria-label="Analyzing">
          <span /><span /><span /><span />
        </div>
      ) : result ? (
        <div className="ai-body">
          <div className="ai-verdict-row">
            <span className={`ai-verdict ${VERDICT_CLASS[result.verdict] || 'balanced'}`}>{result.verdict || 'Balanced'}</span>
            <span className="ai-source mono">{result.source === 'ollama' ? `Ollama · ${result.model || ''}` : result.source === 'gemini' ? `Gemini · ${result.model || ''}` : 'Data Analysis'}</span>
          </div>
          {result.summary && <p className="ai-summary">{result.summary}</p>}
          {Array.isArray(result.highlights) && result.highlights.length > 0 && (
            <ul className="ai-highlights">
              {result.highlights.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          )}
          {result.tradeoff && (
            <p className="ai-tradeoff"><b>Tradeoff:</b> {result.tradeoff}</p>
          )}
          {result.next_step && (
            <p className="ai-next"><b>Next step:</b> {result.next_step}</p>
          )}
        </div>
      ) : null}
    </aside>
  );
}
