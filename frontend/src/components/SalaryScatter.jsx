import React from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { fmtNum, fmtUSD } from '../utils/format';

// Theme-token driven so the chart stays crisp in light & dark palettes.
const AXIS_TICK = { fill: 'var(--dc-muted)', fontSize: 11, fontFamily: 'var(--mono)' };
const GRID_STROKE = 'color-mix(in srgb, var(--dc-fg) 8%, transparent)';
const DOT_STROKE = 'var(--dc-bg)';

const scoreColor = (score) => {
  if (score >= 70) return 'var(--blue)';
  if (score >= 45) return 'var(--amber, var(--dc-accent))';
  return 'var(--dc-muted)';
};

const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="salary-tip">
      <strong>{d.name}</strong>
      <span>Median salary · {fmtUSD(d.avg_salary_usd)}/yr</span>
      <span>Cost of living index · {d.cost_of_living_index}</span>
      <span>Purchasing power · {Math.round(d.dev_purchasing_power_score ?? 0)}/100</span>
      <span>{fmtNum(d.developer_count)} verified developers</span>
    </div>
  );
};

export default function SalaryScatter({ countries = [] }) {
  // Only plot countries with both real axes values — no phantom points at 0,0.
  const data = countries.filter(
    (c) => Number(c.avg_salary_usd) > 0 && Number(c.cost_of_living_index) > 0,
  );

  if (!data.length) return null;

  const maxDevs = Math.max(...data.map((c) => Number(c.developer_count) || 0), 1);
  const minDevs = Math.min(...data.map((c) => Number(c.developer_count) || 0), maxDevs);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 12, right: 20, bottom: 8, left: 4 }}>
        <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 6" vertical={false} />
        <XAxis
          type="number" dataKey="cost_of_living_index" name="Cost of living"
          tick={AXIS_TICK} tickLine={false} axisLine={false}
          domain={['dataMin - 4', 'dataMax + 4']}
          label={{ value: 'Cost of living index →', position: 'insideBottom', offset: -2, fill: 'var(--dc-muted)', fontSize: 10, fontFamily: 'var(--mono)' }}
        />
        <YAxis
          type="number" dataKey="avg_salary_usd" name="Median salary"
          tick={AXIS_TICK} tickLine={false} axisLine={false} width={64}
          tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
          label={{ value: 'Median salary (USD/yr)', angle: -90, position: 'insideLeft', fill: 'var(--dc-muted)', fontSize: 10, fontFamily: 'var(--mono)' }}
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
              fill={scoreColor(Number(c.dev_purchasing_power_score) || 0)}
              fillOpacity={0.82}
              stroke={DOT_STROKE}
              strokeWidth={1.5}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}
