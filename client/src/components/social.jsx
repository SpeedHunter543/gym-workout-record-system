import { useEffect, useState, useCallback } from 'react';
import { Activity, Dumbbell, Flame, Hand, Target, Trophy, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { compact, timeAgo } from '../utils';
import { Avatar, Skeleton } from './ui';

const FEED_STYLE = {
  workout: { icon: Dumbbell, color: 'var(--cyan)' },
  pr: { icon: Trophy, color: 'var(--accent)' },
  goal: { icon: Target, color: 'var(--violet)' },
  exercise: { icon: Flame, color: 'var(--orange)' },
  join: { icon: UserPlus, color: 'var(--pink)' },
};

export function ActivityFeed({ limit = 8 }) {
  const { activity, setActivity, connected } = useSocket();
  const [loading, setLoading] = useState(true);
  const [, tick] = useState(0);

  const refresh = useCallback(
    () =>
      api
        .activity()
        .then((items) =>
          setActivity((live) =>
            [...live, ...items.filter((i) => !live.some((l) => l._id === i._id))]
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
              .slice(0, 40),
          ),
        )
        .catch(() => {})
        .finally(() => setLoading(false)),
    [setActivity],
  );

  useEffect(() => {
    refresh();
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, [refresh]);

  // No WebSocket (e.g. API on Vercel serverless): poll instead so the feed stays fresh.
  useEffect(() => {
    if (connected) return undefined;
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [connected, refresh]);

  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <Activity size={18} color="var(--accent)" /> Live activity
        </h3>
        <span className="row small muted">
          <span className={`live-dot ${connected ? '' : 'off'}`} /> {connected ? 'real-time' : 'auto-refresh'}
        </span>
      </div>
      {loading && !activity.length ? (
        <div className="stack">{[1, 2, 3].map((i) => <Skeleton key={i} h={40} />)}</div>
      ) : activity.length === 0 ? (
        <p className="muted small">No activity yet — log a workout to get things going!</p>
      ) : (
        <div>
          {activity.slice(0, limit).map((a) => {
            const st = FEED_STYLE[a.type] || FEED_STYLE.workout;
            const Icon = st.icon;
            return (
              <div className="feed-item" key={a._id}>
                <div className="feed-icon" style={{ background: `color-mix(in srgb, ${st.color} 14%, transparent)`, color: st.color }}>
                  <Icon size={16} />
                </div>
                <div>
                  <p>{a.message}</p>
                  <time>{timeAgo(a.createdAt)}</time>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Leaderboard() {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api.leaderboard().then(setRows).catch(() => setRows([])), []);
  const { connected } = useSocket();
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (connected) return undefined;
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [connected, load]);
  useSocketEvent('leaderboard:changed', load);

  const rankClass = (i) => ['gold', 'silver', 'bronze'][i] || '';
  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <Trophy size={18} color="#ffd34d" /> Weekly leaderboard
        </h3>
        <span className="hint">by volume</span>
      </div>
      {!rows ? (
        <div className="stack">{[1, 2, 3].map((i) => <Skeleton key={i} h={36} />)}</div>
      ) : rows.length === 0 ? (
        <p className="muted small">Nobody has trained this week yet. Be the first!</p>
      ) : (
        <div className="list">
          {rows.map((r, i) => (
            <div className={`list-item ${r.isMe ? 'me-row' : ''}`} key={r.userId}>
              <span className={`rank ${rankClass(i)}`}>{i + 1}</span>
              <Avatar name={r.name} id={r.userId} size="sm" />
              <div className="grow">
                <div className="title">{r.name}{r.isMe && <span className="muted small"> (you)</span>}</div>
                <div className="meta">{r.workouts} workout{r.workouts === 1 ? '' : 's'}</div>
              </div>
              <b style={{ fontFamily: 'var(--display)' }}>{compact(r.volume)} kg</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OnlineMembers() {
  const { online, socket } = useSocket();
  const { user } = useAuth();
  const toast = useToast();
  const others = online.filter((o) => o.id !== user?._id);

  const highFive = (member) => {
    socket?.emit('highfive', member.id);
    toast.success(`High five sent to ${member.name}`, '🙌 Sent');
  };

  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <span className="live-dot" /> In the gym now
        </h3>
        <span className="hint">{online.length} online</span>
      </div>
      {others.length === 0 ? (
        <p className="muted small">You&apos;re the only one online. Open another browser window and log in as a second member to see live updates.</p>
      ) : (
        <div className="list">
          {others.map((m) => (
            <div className="list-item" key={m.id}>
              <Avatar name={m.name} id={m.id} size="sm" />
              <div className="grow title">{m.name}</div>
              <button type="button" className="btn btn-sm" onClick={() => highFive(m)}>
                <Hand size={14} /> High five
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
