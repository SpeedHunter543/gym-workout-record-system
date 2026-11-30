import { useCallback, useEffect, useState } from 'react';
import { Dumbbell, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import { ConfirmButton, Empty, Modal, Skeleton, Spinner } from '../components/ui';
import { MUSCLE_COLORS } from '../utils';

const EMPTY = { name: '', muscleGroup: 'chest', equipment: 'barbell', description: '' };

function ExerciseForm({ initial, meta, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(initial || EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { name: form.name, muscleGroup: form.muscleGroup, equipment: form.equipment, description: form.description };
      const saved = initial?._id ? await api.updateExercise(initial._id, body) : await api.createExercise(body);
      toast.success(`${saved.name} ${initial?._id ? 'updated' : 'added to the library'}`);
      onSaved(saved);
    } catch (err) {
      setError(err.status === 409 ? 'An exercise with that name already exists' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={initial?._id ? 'Edit exercise' : 'New exercise'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="exercise-form" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner /> : 'Save exercise'}
          </button>
        </>
      }
    >
      <form id="exercise-form" className="form-grid" onSubmit={submit}>
        <div className="field full">
          <label htmlFor="ex-name">Name</label>
          <input id="ex-name" className="input" required minLength={2} maxLength={80} value={form.name} onChange={set('name')} placeholder="e.g. Bulgarian Split Squat" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="ex-muscle">Muscle group</label>
          <select id="ex-muscle" className="select" value={form.muscleGroup} onChange={set('muscleGroup')}>
            {meta.muscleGroups.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ex-eq">Equipment</label>
          <select id="ex-eq" className="select" value={form.equipment} onChange={set('equipment')}>
            {meta.equipment.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="field full">
          <label htmlFor="ex-desc">Description / cues</label>
          <textarea id="ex-desc" className="textarea" maxLength={500} value={form.description} onChange={set('description')} placeholder="Technique cues, setup tips…" />
        </div>
        {error && <div className="error-text full" role="alert">{error}</div>}
      </form>
    </Modal>
  );
}

export default function Exercises() {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [meta, setMeta] = useState({ muscleGroups: [], equipment: [] });
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState(null);

  const load = useCallback(() => api.exercises().then(setItems).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => {
    load();
    api.exerciseMeta().then(setMeta).catch(() => {});
  }, [load]);

  // Live sync: other members' changes appear instantly
  useSocketEvent('exercise:created', (ex) => {
    setItems((prev) => (prev && !prev.some((p) => p._id === ex._id) ? [...prev, ex].sort((a, b) => a.name.localeCompare(b.name)) : prev));
    setFlash(ex._id);
  });
  useSocketEvent('exercise:updated', (ex) => {
    setItems((prev) => prev?.map((p) => (p._id === ex._id ? ex : p)));
    setFlash(ex._id);
  });
  useSocketEvent('exercise:deleted', ({ _id }) => setItems((prev) => prev?.filter((p) => p._id !== _id)));

  const remove = async (ex) => {
    try {
      await api.deleteExercise(ex._id);
      toast.success(`${ex.name} deleted`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const visible = (items || []).filter((e) => (!filter || e.muscleGroup === filter) && (!q || e.name.toLowerCase().includes(q.toLowerCase())));
  const canEdit = (ex) => ex.createdBy?._id === user?._id || user?.role === 'admin';

  return (
    <div className="stack">
      <div className="card">
        <div className="row wrap" style={{ gap: 12 }}>
          <div className="input-icon" style={{ flex: 1, minWidth: 220, maxWidth: 360 }}>
            <Search size={17} />
            <input className="input" placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" />
          </div>
          <div className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
            <Plus size={16} /> New exercise
          </button>
        </div>
        <div className="row wrap mt" style={{ gap: 8 }}>
          <button type="button" className={`chip ${!filter ? 'active' : ''}`} onClick={() => setFilter('')}>All · {items?.length ?? 0}</button>
          {meta.muscleGroups.map((m) => (
            <button type="button" key={m} className={`chip ${filter === m ? 'active' : ''}`} onClick={() => setFilter(filter === m ? '' : m)}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: MUSCLE_COLORS[m] }} /> {m}
            </button>
          ))}
        </div>
      </div>

      {!items ? (
        <div className="grid grid-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} h={150} style={{ borderRadius: 16 }} />)}</div>
      ) : visible.length === 0 ? (
        <div className="card">
          <Empty icon={Dumbbell} title="No exercises match" text="Try another filter, or add it to the shared library." action={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> Add exercise</button>} />
        </div>
      ) : (
        <div className="grid grid-3">
          {visible.map((ex) => {
            const color = MUSCLE_COLORS[ex.muscleGroup];
            return (
              <div className="card ex-card" key={ex._id} style={flash === ex._id ? { borderColor: 'var(--accent)' } : undefined}>
                <div className="row">
                  <div className="ex-icon" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>
                    <Dumbbell size={20} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4>{ex.name}</h4>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      <span className="tag" style={{ color }}>{ex.muscleGroup}</span>
                      <span className="tag">{ex.equipment}</span>
                    </div>
                  </div>
                </div>
                <p>{ex.description || 'No description yet.'}</p>
                <div className="row small muted">
                  <span>by {ex.createdBy?.name || 'unknown'}</span>
                  <div className="spacer" />
                  {canEdit(ex) && (
                    <>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(ex)} aria-label={`Edit ${ex.name}`}>
                        <Pencil size={14} />
                      </button>
                      <ConfirmButton onConfirm={() => remove(ex)} label="" className="btn btn-ghost btn-sm">
                        <Trash2 size={14} />
                      </ConfirmButton>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && meta.muscleGroups.length > 0 && (
        <ExerciseForm
          initial={editing._id ? editing : null}
          meta={meta}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setItems((prev) => {
              const others = (prev || []).filter((p) => p._id !== saved._id);
              return [...others, saved].sort((a, b) => a.name.localeCompare(b.name));
            });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
