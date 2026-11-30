import { Radio } from 'lucide-react';
import { ActivityFeed, Leaderboard, OnlineMembers } from '../components/social';

export default function Community() {
  return (
    <div className="stack">
      <div className="hero" style={{ padding: '22px 26px' }}>
        <div>
          <h2 style={{ fontSize: 22 }}>
            <Radio size={20} style={{ verticalAlign: -3, color: 'var(--accent)' }} /> The gym floor, <span>live</span>
          </h2>
          <p>Everything here updates in real time over WebSockets — try opening a second browser window and logging in as another member.</p>
        </div>
      </div>
      <div className="grid grid-main">
        <ActivityFeed limit={20} />
        <div className="stack">
          <OnlineMembers />
          <Leaderboard />
        </div>
      </div>
    </div>
  );
}
