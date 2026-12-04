import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Dumbbell, History, LayoutDashboard, LogOut, Plus, Target, TrendingUp, Users, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar } from './ui';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, title: 'Dashboard', sub: 'Your training at a glance' },
  { to: '/log', label: 'Log workout', icon: Plus, title: 'Log workout', sub: 'Record exercises, sets, reps and weight' },
  { to: '/history', label: 'History', icon: History, title: 'Workout history', sub: 'Every session you have logged' },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell, title: 'Exercise library', sub: 'Shared by every member — updates live' },
  { to: '/goals', label: 'Goals', icon: Target, title: 'Goals', sub: 'Set targets and track your progress' },
  { to: '/progress', label: 'Progress', icon: TrendingUp, title: 'Progress', sub: 'Strength trends per exercise' },
  { to: '/community', label: 'Community', icon: Users, title: 'Community', sub: 'Who is training, live' },
  { to: '/profile', label: 'Profile', icon: UserCircle, title: 'Profile', sub: 'Account and body stats' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected, online } = useSocket();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to))) || NAV[0];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Dumbbell size={20} strokeWidth={2.5} />
          </div>
          <div className="brand-name">
            Iron<span>Log</span>
          </div>
        </div>
        <button type="button" className="btn btn-primary sidebar-cta" onClick={() => navigate('/log')}>
          <Plus size={18} /> New workout
        </button>
        <div className="nav-label">Training</div>
        {NAV.slice(0, 6).filter((n) => n.to !== '/log').map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">
            <n.icon size={19} /> {n.label}
          </NavLink>
        ))}
        <div className="nav-label">Social &amp; account</div>
        {NAV.slice(6).map((n) => (
          <NavLink key={n.to} to={n.to} className="nav-link">
            <n.icon size={19} /> {n.label}
          </NavLink>
        ))}
        <div className="sidebar-footer">
          <Avatar name={user?.name} id={user?._id} />
          <div className="who">
            <b>{user?.name}</b>
            <small>{user?.role}</small>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{current.title}</h1>
            <div className="sub">{current.sub}</div>
          </div>
          <div className="topbar-right">
            <div className="status-pill hide-sm" title={connected ? 'Real-time connection active' : 'No live connection - data refreshes automatically'}>
              <span className={`live-dot ${connected ? '' : 'off'}`} />
              {connected ? 'Live' : 'Auto-refresh'}
            </div>
            <div className="status-pill" title="Members online">
              <div className="avatars">
                {online.slice(0, 4).map((o) => (
                  <Avatar key={o.id} name={o.name} id={o.id} size="sm" />
                ))}
              </div>
              <span>{online.length} online</span>
            </div>
            <NavLink to="/profile" aria-label="Profile" title="Profile">
              <Avatar name={user?.name} id={user?._id} />
            </NavLink>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav">
        {[NAV[0], NAV[1], NAV[2], NAV[4], NAV[6]].map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <n.icon size={20} />
            {n.label.split(' ')[0]}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

