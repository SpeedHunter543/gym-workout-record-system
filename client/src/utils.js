export const MUSCLE_COLORS = {
  chest: '#c8ff2e',
  back: '#5ee6ff',
  legs: '#a78bfa',
  shoulders: '#ff9f43',
  arms: '#ff6bb5',
  core: '#3ee08f',
  'full body': '#ffd34d',
  cardio: '#ff5d6c',
  other: '#7b8597',
};

const AVATAR_COLORS = ['#c8ff2e', '#5ee6ff', '#a78bfa', '#ff9f43', '#ff6bb5', '#3ee08f', '#ffd34d'];

export function avatarColor(seed = '') {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || '?'
  );
}

export function formatNumber(n, digits = 0) {
  return Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: digits });
}

/** 12400 -> "12.4k" */
export function compact(n) {
  const v = Number(n || 0);
  const trim = (x) => x.toFixed(1).replace(/\.0$/, '');
  if (v >= 1_000_000) return `${trim(v / 1_000_000)}M`;
  if (v >= 10_000) return `${trim(v / 1000)}k`;
  return formatNumber(v);
}

export function formatDate(d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(d).toLocaleDateString(undefined, opts);
}

export function timeAgo(d, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(d).getTime()) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d, { day: 'numeric', month: 'short' });
}

export function toDateInput(d = new Date()) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}

export const setVolume = (s) => (Number(s.reps) || 0) * (Number(s.weight) || 0);
export const entriesVolume = (entries = []) =>
  entries.reduce((t, e) => t + (e.sets || []).reduce((a, s) => a + setVolume(s), 0), 0);
export const estimate1RM = (w, r) => {
  const weight = Number(w) || 0;
  const reps = Number(r) || 0;
  if (!weight || !reps) return 0;
  return reps === 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10;
};

/** Password strength 0-4 for the registration meter. */
export function passwordScore(pw = '') {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/\d/.test(pw) && /[a-zA-Z]/.test(pw)) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) score += 1;
  return score;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
