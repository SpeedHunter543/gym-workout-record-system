import { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Trophy } from 'lucide-react';
import { api } from '../api';
import { LineChart } from '../components/charts';
import { Empty, Skeleton, StatCard } from '../components/ui';
import { compact, formatDate } from '../utils';

const METRICS = [
  { key: 'e1rm', label: 'Est. 1RM', unit: 'kg', color: 'var(--accent)' },
  { key: 'topWeight', label: 'Top weight', unit: 'kg', color: 'var(--cyan)' },
  { key: 'volume', label: 'Volume', unit: 'kg', color: 'var(--violet)' },
];

export default function Progress() {
  const [summary, setSummary] = useState(null);
  const [exId, setExId] = useState('');
  const [points, setPoints] = useState(null);
  const [metric, setMetric] = useState(METRICS[0]);

  useEffect(() => {
    api.summary().then((s) => {
      setSummary(s);
      if (s.records[0]) setExId(s.records[0].exercise);
    }).catch(() => setSummary({ records: [] }));
  }, []);

  useEffect(() => {
    if (!exId) return;
    setPoints(null);
    api.progress(exId).then(setPoints).catch(() => setPoints([]));
  }, [exId]);

  const record = summary?.records.find((r) => r.exercise === exId);
  const series = useMemo(() => (points || []).map((p) => ({ date: p.date, value: p[metric.key] })), [points, metric]);
  const first = points?.[0]?.e1rm || 0;
  const last = points?.[points.length - 1]?.e1rm || 0;
  const change = first ? Math.round(((last - first) / first) * 100) : 0;

  if (!summary) return <Skeleton h={300} style={{ borderRadius: 16 }} />;
  if (!summary.records.length) {
    return (
      <div className="card">
        <Empty icon={TrendingUp} title="No progress data yet" text="Log a few workouts and your strength trends will appear here." />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="row wrap" style={{ gap: 8 }}>
          {summary.records.map((r) => (
            <button type="button" key={r.exercise} className={`chip ${exId === r.exercise ? 'active' : ''}`} style={{ textTransform: 'none' }} onClick={() => setExId(r.exercise)}>
              {r.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-3">
        <StatCard icon={Trophy} label="Best estimated 1RM" value={record?.e1rm ?? '–'} unit="kg" foot={record ? `${record.weight} kg × ${record.reps} on ${formatDate(record.date)}` : ''} />
        <StatCard icon={TrendingUp} label="Change since first session" value={`${change > 0 ? '+' : ''}${change}%`} tint={change >= 0 ? 'var(--success)' : 'var(--danger)'} foot={`${first} → ${last} kg e1RM`} />
        <StatCard icon={TrendingUp} label="Sessions logged" value={points?.length ?? '–'} tint="var(--cyan)" foot={`${compact((points || []).reduce((s, p) => s + p.volume, 0))} kg total volume`} />
      </div>

      <div className="card">
        <div className="card-head">
          <h3>{record?.name}</h3>
          <div className="row" style={{ gap: 6 }}>
            {METRICS.map((m) => (
              <button type="button" key={m.key} className={`chip ${metric.key === m.key ? 'active' : ''}`} onClick={() => setMetric(m)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
        {!points ? <Skeleton h={260} /> : <LineChart data={series} color={metric.color} unit={metric.unit} />}
      </div>
    </div>
  );
}
