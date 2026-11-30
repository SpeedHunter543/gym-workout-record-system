import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Pencil, Plus, RotateCcw, Target, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import { Ring } from '../components/charts';
import { ConfirmButton, Empty, Modal, Skeleton, Spinner } from '../components/ui';
import { formatDate, toDateInput } from '../utils';

function GoalForm({ initial, exercises, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(
    initial
      ? { exercise: initial.exercise._id, targetWeight: initial.targetWeight, targetReps: initial.targetReps, deadline: initial.deadline ? toDateInput(initial.deadline) : '' }
      : { exercise: exercises[0]?._id || '', targetWeight: 100, targetReps: 5, deadline: '' },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { exercise: form.exercise, targetWeight: Number(form.targetWeight), targetReps: Number(form.targetReps), deadline: form.deadline || '' };
    try {
      const saved = initial ? await api.updateGoal(initial._id, body) : await api.createGoal(body);
      toast.success(initial ? 'Goal updated' : 'Goal created — go get it!');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={initial ? 'Edit goal' : 'New goal'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="goal-form" className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : 'Save goal'}</button>
        </>
      }
    >
      <form id="goal-form" className="form-grid" onSubmit={submit}>
        <div className="field full">
          <label htmlFor="g-ex">Exercise</label>
          <select id="g-ex" className="select" required value={form.exercise} onChange={set('exercise')}>
            {exercises.map((ex) => <option key={ex._id} value={ex._id}>{ex.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="g-w">Target weight (kg)</label>
          <input id="g-w" type="number" min="0" max="2000" step="0.5" required className="input" value={form.targetWeight} onChange={set('targetWeight')} />
        </div>
        <div className="field">
          <label htmlFor="g-r">For reps</label>
          <input id="g-r" type="number" min="1" max="1000" required className="input" value={form.targetReps} onChange={set('targetReps')} />
        </div>
        <div className="field full">
          <label htmlFor="g-d">Deadline (optional)</label>
          <input id="g-d" type="date" className="input" value={form.deadline} min={toDateInput()} onChange={set('deadline')} />
        </div>
        {error && <div className="error-text full" role="alert">{error}</div>}
      </form>
    </Modal>
  );
}

export default function Goals() {
  const toast = useToast();
  const [goals, setGoals] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => api.goals().then(setGoals).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => {
    load();
    api.exercises().then(setExercises).catch(() => {});
  }, [load]);
  useSocketEvent('goals:changed', load);
  useSocketEvent('workouts:changed', load);

  const toggle = async (g) => {
    try {
      await api.updateGoal(g._id, { achieved: !g.achieved });
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };
  const remove = async (g) => {
    try {
      await api.deleteGoal(g._id);
      setGoals((prev) => prev.filter((x) => x._id !== g._id));
      toast.success('Goal deleted');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const active = (goals || []).filter((g) => !g.achieved);
  const done = (goals || []).filter((g) => g.achieved);
  const daysLeft = (d) => Math.ceil((new Date(d) - Date.now()) / 86400000);

  const renderGoal = (g) => (
    <div className="card goal-card" key={g._id}>
      <Ring value={g.progress} color={g.achieved ? 'var(--success)' : 'var(--accent)'} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b style={{ fontSize: 16 }}>{g.exercise?.name}</b>
          {g.achieved && <span className="tag" style={{ color: 'var(--success)' }}><CheckCircle2 size={12} /> achieved</span>}
        </div>
        <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, margin: '4px 0' }}>
          {g.targetWeight} kg <span className="muted" style={{ fontSize: 15 }}>× {g.targetReps}</span>
        </div>
        <div className="kv">
          <span>Best: {g.currentBest} kg</span>
          {g.deadline && !g.achieved && (
            <span style={{ color: daysLeft(g.deadline) < 7 ? 'var(--orange)' : undefined }}>
              <CalendarClock size={14} /> {daysLeft(g.deadline) >= 0 ? `${daysLeft(g.deadline)} days left` : 'overdue'}
            </span>
          )}
          {g.achievedAt && <span>on {formatDate(g.achievedAt)}</span>}
        </div>
        <div className="row" style={{ marginTop: 10, gap: 6 }}>
          <button type="button" className="btn btn-sm" onClick={() => toggle(g)}>
            {g.achieved ? <><RotateCcw size={14} /> Re-open</> : <><CheckCircle2 size={14} /> Mark done</>}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(g)} aria-label="Edit goal"><Pencil size={14} /></button>
          <ConfirmButton onConfirm={() => remove(g)} label="" className="btn btn-ghost btn-sm"><Trash2 size={14} /></ConfirmButton>
        </div>
      </div>
    </div>
  );

  return (
    <div className="stack">
      <div className="row">
        <div>
          <h3>Active goals</h3>
          <div className="muted small">Goals complete automatically when you log a matching set.</div>
        </div>
        <div className="spacer" />
        <button type="button" className="btn btn-primary" onClick={() => setEditing({})} disabled={!exercises.length}>
          <Plus size={16} /> New goal
        </button>
      </div>

      {!goals ? (
        <div className="grid grid-2">{[1, 2].map((i) => <Skeleton key={i} h={140} style={{ borderRadius: 16 }} />)}</div>
      ) : active.length === 0 ? (
        <div className="card">
          <Empty icon={Target} title="No active goals" text="Set a strength target like 100 kg × 5 on the bench press." action={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> Create goal</button>} />
        </div>
      ) : (
        <div className="grid grid-2">{active.map(renderGoal)}</div>
      )}

      {done.length > 0 && (
        <>
          <h3 className="mt">Achieved 🎉</h3>
          <div className="grid grid-2">{done.map(renderGoal)}</div>
        </>
      )}

      {editing && exercises.length > 0 && (
        <GoalForm
          initial={editing._id ? editing : null}
          exercises={exercises}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
