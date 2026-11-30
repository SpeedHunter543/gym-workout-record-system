import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Copy, Dumbbell, Plus, Save, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import { Spinner } from '../components/ui';
import { MUSCLE_COLORS, compact, entriesVolume, estimate1RM, toDateInput } from '../utils';

const TEMPLATES = ['Push Day', 'Pull Day', 'Leg Day', 'Upper Body', 'Lower Body', 'Full Body', 'Cardio'];
const newSet = (prev) => ({ reps: prev?.reps ?? 10, weight: prev?.weight ?? 20 });

export default function LogWorkout() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [exercises, setExercises] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', date: toDateInput(), durationMin: 60, notes: '' });
  const [entries, setEntries] = useState([]);
  const [picker, setPicker] = useState('');

  const loadExercises = () => api.exercises().then(setExercises).catch(() => {});
  useEffect(() => {
    loadExercises();
  }, []);
  useSocketEvent('exercise:created', loadExercises);
  useSocketEvent('exercise:updated', loadExercises);
  useSocketEvent('exercise:deleted', loadExercises);

  useEffect(() => {
    if (!editing) return;
    api
      .workout(id)
      .then((w) => {
        setForm({ title: w.title, date: toDateInput(w.date), durationMin: w.durationMin, notes: w.notes });
        setEntries(w.entries.map((e) => ({ exercise: e.exercise._id, sets: e.sets.map((s) => ({ ...s })) })));
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [editing, id, toast]);

  const exById = useMemo(() => Object.fromEntries(exercises.map((e) => [e._id, e])), [exercises]);
  const volume = entriesVolume(entries);
  const totalSets = entries.reduce((s, e) => s + e.sets.length, 0);

  const addExercise = (exId) => {
    if (!exId) return;
    setEntries((prev) => [...prev, { exercise: exId, sets: [newSet(), newSet(), newSet()] }]);
    setPicker('');
  };
  const updateSet = (ei, si, key, value) =>
    setEntries((prev) => prev.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, [key]: value } : s)) })));
  const addSet = (ei) => setEntries((prev) => prev.map((e, i) => (i === ei ? { ...e, sets: [...e.sets, newSet(e.sets[e.sets.length - 1])] } : e)));
  const removeSet = (ei, si) => setEntries((prev) => prev.map((e, i) => (i === ei ? { ...e, sets: e.sets.filter((_, j) => j !== si) } : e)).filter((e) => e.sets.length));
  const removeEntry = (ei) => setEntries((prev) => prev.filter((_, i) => i !== ei));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!entries.length) return setError('Add at least one exercise');
    setBusy(true);
    const body = {
      ...form,
      durationMin: Number(form.durationMin) || 0,
      date: new Date(form.date).toISOString(),
      entries: entries.map((en) => ({ exercise: en.exercise, sets: en.sets.map((s) => ({ reps: Number(s.reps), weight: Number(s.weight) })) })),
    };
    try {
      const saved = editing ? await api.updateWorkout(id, body) : await api.createWorkout(body);
      if (saved.prs?.length) {
        toast.show({ type: 'pr', title: `🏆 New PR${saved.prs.length > 1 ? 's' : ''}!`, message: saved.prs.map((p) => `${p.name}: ${p.e1rm} kg e1RM`).join(' · '), confetti: true, timeout: 6000 });
      }
      if (saved.goalsAchieved) {
        toast.show({ type: 'pr', title: '🎯 Goal achieved!', message: `You smashed ${saved.goalsAchieved} goal${saved.goalsAchieved > 1 ? 's' : ''}`, confetti: true });
      }
      toast.success(editing ? 'Workout updated' : `"${saved.title}" saved — ${compact(saved.totalVolume)} kg volume`);
      navigate('/history');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  if (loading) return <div className="card"><Spinner /> Loading workout…</div>;

  return (
    <form onSubmit={submit} className="stack">
      <div className="card">
        <div className="card-head">
          <h3>{editing ? 'Edit session' : 'Session details'}</h3>
        </div>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="title">Workout title</label>
            <input id="title" className="input" required maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Push Day" />
            <div className="row wrap" style={{ marginTop: 6 }}>
              {TEMPLATES.map((t) => (
                <button type="button" key={t} className={`chip ${form.title === t ? 'active' : ''}`} onClick={() => setForm({ ...form, title: t })}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" className="input" required value={form.date} max={toDateInput()} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="duration">Duration (minutes)</label>
            <input id="duration" type="number" min="0" max="600" className="input" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} />
          </div>
          <div className="field full">
            <label htmlFor="notes">Notes</label>
            <textarea id="notes" className="textarea" maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="How did it feel? Energy, sleep, anything to remember…" />
          </div>
        </div>
      </div>

      {entries.map((entry, ei) => {
        const ex = exById[entry.exercise];
        const best = Math.max(0, ...entry.sets.map((s) => estimate1RM(s.weight, s.reps)));
        return (
          <div className="entry-card" key={`${entry.exercise}-${ei}`}>
            <div className="entry-head">
              <span className="entry-num">{ei + 1}</span>
              <div className="grow" style={{ flex: 1 }}>
                <b style={{ fontSize: 16 }}>{ex?.name || 'Exercise'}</b>
                <div className="row small muted" style={{ gap: 8 }}>
                  {ex && <span className="tag" style={{ color: MUSCLE_COLORS[ex.muscleGroup] }}>{ex.muscleGroup}</span>}
                  <span>{compact(entriesVolume([entry]))} kg volume</span>
                  {best > 0 && <span>· best e1RM {best} kg</span>}
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => removeEntry(ei)} aria-label="Remove exercise">
                <Trash2 size={17} />
              </button>
            </div>
            <table className="sets-table">
              <thead>
                <tr>
                  <th style={{ width: 50 }}>Set</th>
                  <th>Weight (kg)</th>
                  <th>Reps</th>
                  <th style={{ width: 90 }}>Volume</th>
                  <th style={{ width: 44 }} />
                </tr>
              </thead>
              <tbody>
                {entry.sets.map((s, si) => (
                  <tr key={si}>
                    <td><span className="set-badge">{si + 1}</span></td>
                    <td>
                      <input aria-label={`Set ${si + 1} weight`} className="input" type="number" min="0" max="2000" step="0.5" required value={s.weight} onChange={(e) => updateSet(ei, si, 'weight', e.target.value)} />
                    </td>
                    <td>
                      <input aria-label={`Set ${si + 1} reps`} className="input" type="number" min="0" max="1000" required value={s.reps} onChange={(e) => updateSet(ei, si, 'reps', e.target.value)} />
                    </td>
                    <td className="muted">{compact((Number(s.reps) || 0) * (Number(s.weight) || 0))}</td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => removeSet(ei, si)} aria-label="Remove set">
                        <X size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="row" style={{ marginTop: 10 }}>
              <button type="button" className="btn btn-sm" onClick={() => addSet(ei)}>
                <Plus size={14} /> Add set
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEntries((p) => [...p.slice(0, ei + 1), { ...entry, sets: entry.sets.map((x) => ({ ...x })) }, ...p.slice(ei + 1)])}>
                <Copy size={14} /> Duplicate
              </button>
            </div>
          </div>
        );
      })}

      <div className="card" style={{ borderStyle: 'dashed' }}>
        <div className="row wrap">
          <div className="ex-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Dumbbell size={20} />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="picker" className="small muted">Add an exercise</label>
            <select id="picker" className="select" value={picker} onChange={(e) => addExercise(e.target.value)}>
              <option value="">Choose from {exercises.length} exercises…</option>
              {Object.entries(
                exercises.reduce((g, ex) => {
                  (g[ex.muscleGroup] ||= []).push(ex);
                  return g;
                }, {}),
              ).map(([group, list]) => (
                <optgroup key={group} label={group.toUpperCase()}>
                  {list.map((ex) => (
                    <option key={ex._id} value={ex._id}>{ex.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="error-text" role="alert">{error}</div>}

      <div className="summary-bar">
        <div>
          <div className="k">Exercises</div>
          <div className="v">{entries.length}</div>
        </div>
        <div>
          <div className="k">Sets</div>
          <div className="v">{totalSets}</div>
        </div>
        <div>
          <div className="k">Volume</div>
          <div className="v" style={{ color: 'var(--accent)' }}>{compact(volume)} kg</div>
        </div>
        <div className="spacer" />
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? <Spinner /> : <Save size={17} />} {editing ? 'Save changes' : 'Finish workout'}
        </button>
      </div>
    </form>
  );
}
