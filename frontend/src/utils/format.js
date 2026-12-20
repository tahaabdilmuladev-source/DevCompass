// Shared number formatting — always en-US so the UI never mixes
// "$142 966,66" (browser locale) with "$22,000" (backend number_format).

export const fmtNum = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v).toLocaleString('en-US') : '—';
};

export const fmtUSD = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? `$${Math.round(v).toLocaleString('en-US')}` : '—';
};
