import React from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, Customized,
} from 'recharts';
import { fmtNum, fmtUSD } from '../utils/format';

// Theme-token driven so the chart stays crisp in light & dark palettes.
const AXIS_TICK = { fill: 'var(--dc-muted)', fontSize: 11, fontFamily: 'var(--mono)' };
const GRID_STROKE = 'color-mix(in srgb, var(--dc-fg) 8%, transparent)';
const DOT_STROKE = 'var(--dc-bg)';
// Fixed hues for mid/low tiers — --amber aliases --dc-accent (identical to
// --blue) and --dc-muted is grey, so token aliases produced three lavender/
// grey variants. These read distinctly on both dark and light canvases.
const TIER_COLORS = {
  high: 'var(--blue)',
  mid: '#e8a33d',
  low: '#2fb3a3',
};

const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="salary-tip">
      <strong>{d.name}</strong>
      <span>Average salary · {fmtUSD(d.avg_salary_usd)}/yr</span>
      <span>Cost of living index · {d.cost_of_living_index}</span>
      <span>Purchasing power · {Math.round(d.dev_purchasing_power_score ?? 0)}/100</span>
      <span>{fmtNum(d.developer_count)} verified developers</span>
    </div>
  );
};

// SVG layer that pins name labels on the two analyst outliers:
// highest average salary and lowest cost of living.
const OutlierLabels = ({ xAxisMap, yAxisMap, outliers }) => {
  const xScale = xAxisMap && Object.values(xAxisMap)[0]?.scale;
  const yScale = yAxisMap && Object.values(yAxisMap)[0]?.scale;
  if (!xScale || !yScale || !outliers?.length) return null;
  return outliers.map((d) => {
    const x = xScale(Number(d.cost_of_living_index));
    const y = yScale(Number(d.avg_salary_usd));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const above = y > 60;
    return (
      <text
        key={`lbl-${d.name}`}
        x={x}
        y={above ? y - 14 : y + 22}
        textAnchor="middle"
        fontSize={10}
        fontFamily="var(--mono)"
        fill="var(--dc-fg)"
        stroke="var(--dc-bg)"
        strokeWidth={3}
        paintOrder="stroke"
      >
        {d.name}
      </text>
    );
  });
};

export default function SalaryScatter({ countries = [] }) {
  // Only plot countries with both real axes values — no phantom points at 0,0.
  const data = countries.filter(
    (c) => Number(c.avg_salary_usd) > 0 && Number(c.cost_of_living_index) > 0,
  );

  if (!data.length) return null;

  const maxDevs = Math.max(...data.map((c) => Number(c.developer_count) || 0), 1);
  const minDevs = Math.min(...data.map((c) => Number(c.developer_count) || 0), maxDevs);

  // Tertile thresholds keep the three tiers populated — fixed cutoffs left
  // most bubbles clustered in the muted tier.
  const scores = data.map((c) => Number(c.dev_purchasing_power_score) || 0).sort((a, b) => a - b);
  const tMid = scores[Math.floor(scores.length / 3)] ?? 0;
  const tHigh = scores[Math.floor((scores.length * 2) / 3)] ?? 100;
  const tierColor = (s) => (s >= tHigh ? TIER_COLORS.high : s >= tMid ? TIER_COLORS.mid : TIER_COLORS.low);

  const topSalary = [...data].sort((a, b) => b.avg_salary_usd - a.avg_salary_usd)[0];
  const lowestCost = [...data].sort((a, b) => a.cost_of_living_index - b.cost_of_living_index)[0];
  const outlierNames = new Set([topSalary?.name, lowestCost?.name].filter(Boolean));
  const outliers = data.filter((c) => outlierNames.has(c.name));

  return (
    <div className="salary-scatter">
      <div className="salary-scatter-chart">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 24, bottom: 34, left: 8 }}>
            <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 6" vertical={false} />
            <XAxis
              type="number" dataKey="cost_of_living_index" name="Cost of living"
              tick={AXIS_TICK} tickLine={false} axisLine={false}
              allowDecimals={false} tickCount={8} tickMargin={6}
              domain={['dataMin - 4', 'dataMax + 4']}
              tickFormatter={(v) => Math.round(v)}
              label={{ value: 'Cost of living index →', position: 'insideBottom', offset: -2, fill: 'var(--dc-muted)', fontSize: 10, fontFamily: 'var(--mono)' }}
            />
            <YAxis
              type="number" dataKey="avg_salary_usd" name="Average salary"
              tick={AXIS_TICK} tickLine={false} axisLine={false} width={88}
              allowDecimals={false} tickCount={6} tickMargin={6} minTickGap={26}
              domain={[0, 'dataMax + 8000']}
              tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
              label={{ value: 'Average salary (USD/yr)', angle: -90, position: 'insideLeft', offset: 10, fill: 'var(--dc-muted)', fontSize: 10, fontFamily: 'var(--mono)' }}
            />
            <ZAxis
              type="number" dataKey="developer_count" range={[40, 380]}
              domain={[Math.max(0, minDevs * 0.5), maxDevs]}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--dc-border)', strokeDasharray: '4 4' }} />
            <Scatter data={data} isAnimationActive>
              {data.map((c) => (
                <Cell
                  key={c.id ?? c.name}
                  fill={tierColor(Number(c.dev_purchasing_power_score) || 0)}
                  fillOpacity={0.82}
                  stroke={DOT_STROKE}
                  strokeWidth={1.5}
                />
              ))}
            </Scatter>
            <Customized component={<OutlierLabels outliers={outliers} />} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="salary-legend" aria-hidden="true">
        <span className="salary-legend-item"><i style={{ background: TIER_COLORS.high }} />Purchasing Power (PP) ≥ {tHigh}</span>
        <span className="salary-legend-item"><i style={{ background: TIER_COLORS.mid }} />PP {tMid}–{tHigh}</span>
        <span className="salary-legend-item"><i style={{ background: TIER_COLORS.low }} />PP &lt; {tMid}</span>
      </div>
    </div>
  );
}
