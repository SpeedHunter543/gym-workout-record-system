import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dumbbell, Lock, Mail, Radio, ShieldCheck, TrendingUp, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { passwordScore } from '../utils';
import { Spinner } from '../components/ui';

const METER = ['var(--danger)', 'var(--orange)', '#ffd34d', 'var(--success)'];

function AuthArt() {
  return (
    <section className="auth-art">
      <div className="auth-grid-bg" />
      <div className="brand" style={{ position: 'relative' }}>
        <div className="brand-mark">
          <Dumbbell size={20} strokeWidth={2.5} />
        </div>
        <div className="brand-name">
          Iron<span>Log</span>
        </div>
      </div>
      <div style={{ position: 'relative' }}>
        <h1>
          Every rep.<br />Every set.<br /><span>Recorded.</span>
        </h1>
        <p>
          The gym workout record system that tracks your sessions, spots your personal records and keeps the whole gym in
          sync — live.
        </p>
      </div>
      <div className="auth-features">
        <div className="auth-feature">
          <TrendingUp size={20} color="var(--accent)" />
          <b>Progress tracking</b>
          <span>Volume, PRs &amp; e1RM trends</span>
        </div>
        <div className="auth-feature">
          <Radio size={20} color="var(--cyan)" />
          <b>Live community</b>
          <span>Real-time feed &amp; leaderboard</span>
        </div>
        <div className="auth-feature">
          <ShieldCheck size={20} color="var(--violet)" />
          <b>Secure</b>
          <span>Hashed passwords &amp; JWT</span>
        </div>
      </div>
    </section>
  );
}

function Field({ icon: Icon, label, ...props }) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{label}</label>
      <div className="input-icon">
        <Icon size={17} />
        <input className="input" {...props} />
      </div>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <AuthArt />
      <section className="auth-panel">
        <form className="auth-box" onSubmit={submit}>
          <h2>Welcome back</h2>
          <p className="lead">Log in to continue your training log.</p>
          <div className="stack">
            <Field icon={Mail} id="email" label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
            <Field icon={Lock} id="password" label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
            {error && <div className="error-text" role="alert">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? <Spinner /> : 'Log in'}
            </button>
          </div>
          <p className="auth-switch">
            New here? <Link to="/register">Create an account</Link>
          </p>
        </form>
      </section>
    </main>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const score = passwordScore(form.password);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    if (score < 2) return setError('Password must be 8+ characters and include letters and numbers');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <main className="auth">
      <AuthArt />
      <section className="auth-panel">
        <form className="auth-box" onSubmit={submit}>
          <h2>Create your account</h2>
          <p className="lead">Start recording workouts in under a minute.</p>
          <div className="stack">
            <Field icon={User} id="name" label="Full name" required value={form.name} onChange={set('name')} placeholder="Hamza Ali" />
            <Field icon={Mail} id="email" label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" />
            <div>
              <Field icon={Lock} id="password" label="Password" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} placeholder="At least 8 characters" />
              <div className="pw-meter" aria-label={`Password strength ${score} of 4`}>
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} style={i < score ? { background: METER[score - 1] } : undefined} />
                ))}
              </div>
            </div>
            <Field icon={Lock} id="confirm" label="Confirm password" type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" />
            {error && <div className="error-text" role="alert">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? <Spinner /> : 'Create account'}
            </button>
          </div>
          <p className="auth-switch">
            Already a member? <Link to="/login">Log in</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
