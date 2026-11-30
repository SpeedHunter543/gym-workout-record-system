import { useState } from 'react';
import { compact, formatDate } from '../utils';

/** Vertical bar chart (pure SVG, no chart library). data: [{ label, value }] */
export function BarChart({ data = [], height = 220, color = 'var(--accent)', format = compact }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = height;
  const pad = { t: 24, r: 8, b: 28, l: 44 };
  const max = Math.max(1, ...data.map((d) => d.value)) * 1.1;
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bw = (iw / Math.max(1, data.length)) * 0.56;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart">
      <defs>
        <linearGradient id="barGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor={color} stopOpacity="0.35" />
        </linearGradient>
      </defs>
      {ticks.map((t) => {
        const y = pad.t + ih - t * ih;
        return (
          <g key={t}>
            <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y} y2={y} />
            <text x={pad.l - 8} y={y + 4} textAnchor="end">{format(max * t)}</text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const x = pad.l + (iw / data.length) * i + (iw / data.length - bw) / 2;
        const h = (d.value / max) * ih;
        const y = pad.t + ih - h;
        const active = hover === i;
        return (
          <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x - 6} y={pad.t} width={bw + 12} height={ih} fill="transparent" />
            <rect x={x} y={y} width={bw} height={Math.max(h, 2)} rx="6" fill="url(#barGrad)" opacity={hover === null || active ? 1 : 0.45} />
            <text x={x + bw / 2} y={H - 8} textAnchor="middle">{d.label}</text>
            {active && (
              <text className="tooltip-label" x={x + bw / 2} y={y - 8} textAnchor="middle">
                {format(d.value)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Smooth line/area chart. data: [{ date, value }] */
export function LineChart({ data = [], height = 260, color = 'var(--cyan)', unit = 'kg' }) {
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = height;
  const pad = { t: 24, r: 16, b: 30, l: 44 };
  if (!data.length) return null;
  const vals = data.map((d) => d.value);
  const min = Math.min(...vals) * 0.9;
  const max = Math.max(...vals) * 1.08 || 1;
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i) => pad.l + (data.length === 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v) => pad.t + ih - ((v - min) / (max - min || 1)) * ih;
  const pts = data.map((d, i) => [x(i), y(d.value)]);
  const line = pts.reduce((acc, [px, py], i) => {
    if (i === 0) return `M${px},${py}`;
    const [qx, qy] = pts[i - 1];
    const cx = (qx + px) / 2;
    return `${acc} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, '');
  const area = `${line} L${pts[pts.length - 1][0]},${pad.t + ih} L${pts[0][0]},${pad.t + ih} Z`;
  const ticks = [0, 0.5, 1].map((t) => min + (max - min) * t);
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Progress chart">
      <defs>
        <linearGradient id="areaGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{Math.round(t)}</text>
        </g>
      ))}
      <path d={area} fill="url(#areaGrad)" />
      <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      {pts.map(([px, py], i) => (
        <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <circle cx={px} cy={py} r="14" fill="transparent" />
          <circle cx={px} cy={py} r={hover === i ? 6 : 4} fill="var(--bg)" stroke={color} strokeWidth="2.5" />
          {i % labelEvery === 0 && (
            <text x={px} y={H - 8} textAnchor="middle">{formatDate(data[i].date, { day: 'numeric', month: 'short' })}</text>
          )}
          {hover === i && (
            <text className="tooltip-label" x={px} y={py - 14} textAnchor="middle">
              {data[i].value} {unit}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Donut chart. data: [{ label, value, color }] */
export function Donut({ data = [], size = 180, thickness = 22, center }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Donut chart">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
      {data.map((d) => {
        const len = (d.value / total) * c;
        const el = (
          <circle
            key={d.label}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={d.color}
            strokeWidth={thickness}
            strokeDasharray={`${Math.max(len - 3, 0)} ${c}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            strokeLinecap="butt"
          />
        );
        offset += len;
        return el;
      })}
      {center && (
        <>
          <text x="50%" y="47%" textAnchor="middle" fill="var(--text)" style={{ font: '700 26px var(--display)' }}>
            {center.value}
          </text>
          <text x="50%" y="61%" textAnchor="middle" fill="var(--muted)" style={{ fontSize: 12 }}>
            {center.label}
          </text>
        </>
      )}
    </svg>
  );
}

export function Ring({ value = 0, size = 84, stroke = 8, color = 'var(--accent)' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (Math.min(100, value) / 100) * c}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <b>{Math.round(value)}%</b>
    </div>
  );
}
