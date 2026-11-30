import { useState } from 'react';
import { Ruler, Save, Scale, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, ConfirmButton, Spinner } from '../components/ui';
import { formatDate } from '../utils';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user?.name || '', bodyWeightKg: user?.bodyWeightKg || '', heightCm: user?.heightCm || '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const bmi = form.bodyWeightKg && form.heightCm ? (form.bodyWeightKg / (form.heightCm / 100) ** 2).toFixed(1) : null;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await api.updateMe({ name: form.name, bodyWeightKg: form.bodyWeightKg ? Number(form.bodyWeightKg) : '', heightCm: form.heightCm ? Number(form.heightCm) : '' });
      setUser(updated);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    await api.deleteMe();
    toast.success('Your account and data were deleted');
    logout();
  };

  return (
    <div className="grid grid-main">
      <form className="card" onSubmit={save}>
        <div className="row" style={{ gap: 16, marginBottom: 22 }}>
          <Avatar name={user?.name} id={user?._id} size="lg" />
          <div>
            <h2 style={{ fontSize: 22 }}>{user?.name}</h2>
            <div className="muted">{user?.email} · member since {user?.createdAt ? formatDate(user.createdAt) : '—'}</div>
          </div>
        </div>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="p-name">Display name</label>
            <input id="p-name" className="input" required minLength={2} maxLength={60} value={form.name} onChange={set('name')} />
          </div>
          <div className="field">
            <label htmlFor="p-w"><Scale size={13} /> Body weight (kg)</label>
            <input id="p-w" type="number" min="20" max="400" step="0.1" className="input" value={form.bodyWeightKg} onChange={set('bodyWeightKg')} />
          </div>
          <div className="field">
            <label htmlFor="p-h"><Ruler size={13} /> Height (cm)</label>
            <input id="p-h" type="number" min="80" max="260" className="input" value={form.heightCm} onChange={set('heightCm')} />
          </div>
        </div>
        {bmi && <p className="muted small">BMI: <b style={{ color: 'var(--text)' }}>{bmi}</b></p>}
        <div className="row mt" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : <Save size={16} />} Save profile</button>
        </div>
      </form>

      <div className="card" style={{ borderColor: 'rgba(255,93,108,0.3)' }}>
        <div className="card-head">
          <h3><ShieldAlert size={18} color="var(--danger)" /> Danger zone</h3>
        </div>
        <p className="muted small">Permanently delete your account, all workouts and goals. This cannot be undone.</p>
        <ConfirmButton onConfirm={deleteAccount} label="Delete my account" className="btn btn-danger" />
      </div>
    </div>
  );
}
