import { useEffect, useState } from 'react';
import { TrendingUp, Trophy } from 'lucide-react';
import { api } from '../api';
import { Empty, Skeleton, StatCard } from '../components/ui';
import { compact, formatDate, formatNumber } from '../utils';

export default function Progress() {
  const [summary, setSummary] = useState(null);
  const [exId, setExId] = useState('');
  const [points, setPoints] = useState(null);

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
          <h3>{record?.name} – session history</h3>
          <span className="hint">newest first</span>
        </div>
        {!points ? (
          <Skeleton h={200} />
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Date</th><th>Top weight (kg)</th><th>Est. 1RM (kg)</th><th>Volume (kg)</th></tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.date}>
                  <td>{formatDate(p.date)}</td>
                  <td>{p.topWeight}</td>
                  <td>{p.e1rm}</td>
                  <td>{formatNumber(p.volume)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
