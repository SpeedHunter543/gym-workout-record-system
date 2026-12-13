import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, Clock, Dumbbell, Flame, Plus, Trophy, Weight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { ActivityFeed, Leaderboard } from '../components/social';
import { Empty, Skeleton, StatCard } from '../components/ui';
import { MUSCLE_COLORS, compact, formatDate, formatNumber, greeting } from '../utils';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);

  const load = useCallback(() => {
    api.summary().then(setSummary).catch(() => {});
    api.workouts({ limit: 5 }).then(setRecent).catch(() => {});
  }, []);
  useEffect(load, [load]);
  useSocketEvent('workouts:changed', load);

  const muscleData = summary
    ? Object.entries(summary.muscles).map(([label, value]) => ({ label, value, color: MUSCLE_COLORS[label] || MUSCLE_COLORS.other }))
    : [];
  const totalSets = muscleData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="stack">
      <section className="hero">
        <Dumbbell className="hero-art" size={220} />
        <div style={{ position: 'relative' }}>
          <h2>
            {greeting()}, <span>{user?.name?.split(' ')[0]}</span> 💪
          </h2>
          <p>
            {summary?.thisWeek
              ? `You've trained ${summary.thisWeek} time${summary.thisWeek === 1 ? '' : 's'} this week. Keep the streak alive!`
              : 'No sessions yet this week — today is a great day to start.'}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/log')} style={{ position: 'relative' }}>
          <Plus size={18} /> Log a workout
        </button>
      </section>

      <div className="grid grid-4">
        {summary ? (
          <>
            <StatCard icon={CalendarCheck} label="Total workouts" value={formatNumber(summary.totalWorkouts)} tint="var(--accent)" foot={`${summary.thisWeek} this week`} />
            <StatCard icon={Weight} label="Volume lifted" value={compact(summary.totalVolume)} unit="kg" tint="var(--cyan)" foot="reps × weight, all time" />
            <StatCard icon={Flame} label="Week streak" value={summary.streakWeeks} unit={summary.streakWeeks === 1 ? 'week' : 'weeks'} tint="var(--orange)" foot="consecutive weeks trained" />
            <StatCard icon={Clock} label="Time training" value={formatNumber(summary.totalMinutes / 60, 1)} unit="hrs" tint="var(--violet)" foot={`${formatNumber(summary.totalMinutes)} minutes`} />
          </>
        ) : (
          [1, 2, 3, 4].map((i) => <Skeleton key={i} h={138} style={{ borderRadius: 16 }} />)
        )}
      </div>

      <div className="grid grid-main">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>Weekly volume</h3>
              <span className="hint">last 8 weeks · kg</span>
            </div>
            {summary ? (
              <table className="data-table">
                <thead>
                  <tr><th>Week starting</th><th>Workouts</th><th>Volume (kg)</th></tr>
                </thead>
                <tbody>
                  {[...summary.weekly].reverse().map((w) => (
                    <tr key={w.week}>
                      <td>{formatDate(w.week, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td>{w.count}</td>
                      <td>{formatNumber(w.volume)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Skeleton h={220} />
            )}
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-head">
                <h3>Muscle split</h3>
                <span className="hint">sets per group</span>
              </div>
              {totalSets ? (
                <div className="list">
                  {muscleData.map((d) => (
                    <div className="list-item" key={d.label}>
                      <span className="tag" style={{ color: d.color }}>{d.label}</span>
                      <div className="grow" />
                      <b>{d.value} sets</b>
                      <span className="muted small">{Math.round((d.value / totalSets) * 100)}%</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted small">Log a workout to see which muscles you train most.</p>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <h3>
                  <Trophy size={18} color="var(--accent)" /> Personal records
                </h3>
                <Link to="/progress" className="hint">View all →</Link>
              </div>
              {summary?.records?.length ? (
                <div className="list">
                  {summary.records.slice(0, 4).map((r) => (
                    <div className="list-item" key={r.exercise}>
                      <div className="grow">
                        <div className="title">{r.name}</div>
                        <div className="meta">
                          {r.weight} kg × {r.reps} · {formatDate(r.date, { day: 'numeric', month: 'short' })}
                        </div>
                      </div>
                      <span className="tag" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{r.e1rm} e1RM</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted small">Your best lifts will appear here.</p>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Recent workouts</h3>
              <Link to="/history" className="hint">See history →</Link>
            </div>
            {recent.length === 0 ? (
              <Empty icon={Dumbbell} title="No workouts yet" text="Your logged sessions will show up here." action={<Link className="btn btn-primary" to="/log"><Plus size={16} /> Log first workout</Link>} />
            ) : (
              <div className="list">
                {recent.map((w) => (
                  <Link to={`/history?open=${w._id}`} className="list-item" key={w._id}>
                    <div className="workout-date">
                      <b>{new Date(w.date).getDate()}</b>
                      <small>{formatDate(w.date, { month: 'short' })}</small>
                    </div>
                    <div className="grow">
                      <div className="title">{w.title}</div>
                      <div className="meta">
                        {w.entries.length} exercise{w.entries.length === 1 ? '' : 's'} · {w.entries.reduce((s, e) => s + e.sets.length, 0)} sets
                        {w.durationMin ? ` · ${w.durationMin} min` : ''}
                      </div>
                    </div>
                    <b style={{ fontFamily: 'var(--display)' }}>{compact(w.totalVolume)} kg</b>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <ActivityFeed limit={7} />
          <Leaderboard />
        </div>
      </div>
    </div>
  );
}
