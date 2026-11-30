import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Clock, Dumbbell, Layers, Pencil, Plus, Trash2, Weight } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import { ConfirmButton, Empty, Skeleton } from '../components/ui';
import { MUSCLE_COLORS, compact, estimate1RM, formatDate } from '../utils';

export default function History() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(params.get('open'));
  const [range, setRange] = useState({ from: '', to: '' });
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    const p = {};
    if (range.from) p.from = range.from;
    if (range.to) p.to = `${range.to}T23:59:59`;
    api.workouts(p).then(setItems).catch((e) => toast.error(e.message));
  }, [range, toast]);
  useEffect(load, [load]);
  useSocketEvent('workouts:changed', load);

  const remove = async (id) => {
    try {
      await api.deleteWorkout(id);
      setItems((prev) => prev.filter((w) => w._id !== id));
      toast.success('Workout deleted');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const filtered = (items || []).filter((w) => !q || w.title.toLowerCase().includes(q.toLowerCase()) || w.entries.some((e) => e.exercise?.name?.toLowerCase().includes(q.toLowerCase())));

  // group by month
  const groups = filtered.reduce((acc, w) => {
    const key = formatDate(w.date, { month: 'long', year: 'numeric' });
    (acc[key] ||= []).push(w);
    return acc;
  }, {});

  return (
    <div className="stack">
      <div className="card">
        <div className="row wrap" style={{ gap: 12 }}>
          <input className="input" style={{ maxWidth: 280 }} placeholder="Search title or exercise…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search workouts" />
          <div className="row">
            <span className="small muted">From</span>
            <input type="date" className="input" style={{ width: 160 }} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="From date" />
            <span className="small muted">to</span>
            <input type="date" className="input" style={{ width: 160 }} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="To date" />
          </div>
          <div className="spacer" />
          <Link to="/log" className="btn btn-primary">
            <Plus size={16} /> New workout
          </Link>
        </div>
      </div>

      {!items ? (
        [1, 2, 3].map((i) => <Skeleton key={i} h={86} style={{ borderRadius: 16 }} />)
      ) : filtered.length === 0 ? (
        <div className="card">
          <Empty icon={Dumbbell} title="No workouts found" text={items.length ? 'Try a different search or date range.' : 'Log your first session to start your history.'} action={<Link to="/log" className="btn btn-primary"><Plus size={16} /> Log workout</Link>} />
        </div>
      ) : (
        Object.entries(groups).map(([month, list]) => (
          <div key={month} className="stack" style={{ gap: 12 }}>
            <div className="row">
              <h3 style={{ fontSize: 15 }}>{month}</h3>
              <span className="muted small">
                {list.length} session{list.length === 1 ? '' : 's'} · {compact(list.reduce((s, w) => s + w.totalVolume, 0))} kg
              </span>
            </div>
            {list.map((w) => {
              const isOpen = open === w._id;
              const sets = w.entries.reduce((s, e) => s + e.sets.length, 0);
              return (
                <div className="card workout-card" key={w._id}>
                  <div className="workout-row" onClick={() => setOpen(isOpen ? null : w._id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(isOpen ? null : w._id)}>
                    <div className="workout-date">
                      <b>{new Date(w.date).getDate()}</b>
                      <small>{formatDate(w.date, { weekday: 'short' })}</small>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{w.title}</div>
                      <div className="kv" style={{ marginTop: 4 }}>
                        <span><Dumbbell size={14} /> {w.entries.length} exercises</span>
                        <span><Layers size={14} /> {sets} sets</span>
                        <span><Weight size={14} /> {compact(w.totalVolume)} kg</span>
                        {w.durationMin > 0 && <span><Clock size={14} /> {w.durationMin} min</span>}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      {[...new Set(w.entries.map((e) => e.exercise?.muscleGroup))].slice(0, 3).map((m) => (
                        <span key={m} className="tag hide-sm" style={{ color: MUSCLE_COLORS[m] }}>{m}</span>
                      ))}
                    </div>
                    <ChevronDown size={18} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: '0.2s', color: 'var(--muted)' }} />
                  </div>
                  {isOpen && (
                    <div className="workout-detail">
                      <div className="grid grid-2" style={{ gap: 12 }}>
                        {w.entries.map((e, i) => (
                          <div key={i} className="card" style={{ padding: 14 }}>
                            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                              <b>{e.exercise?.name || 'Deleted exercise'}</b>
                              <span className="muted small">best e1RM {Math.max(...e.sets.map((s) => estimate1RM(s.weight, s.reps)))} kg</span>
                            </div>
                            <div className="row wrap" style={{ gap: 6 }}>
                              {e.sets.map((s, j) => (
                                <span key={j} className="tag">{s.weight} kg × {s.reps}</span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      {w.notes && <p className="muted" style={{ margin: '14px 0 0' }}>“{w.notes}”</p>}
                      <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-sm" onClick={() => navigate(`/log/${w._id}`)}>
                          <Pencil size={14} /> Edit
                        </button>
                        <ConfirmButton onConfirm={() => remove(w._id)}>
                          <Trash2 size={14} />
                        </ConfirmButton>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
