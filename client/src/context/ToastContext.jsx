import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Trophy } from 'lucide-react';

const ToastContext = createContext({ show: () => {} });

const ICONS = {
  success: <CheckCircle2 size={20} color="var(--success)" />,
  error: <AlertCircle size={20} color="var(--danger)" />,
  info: <Info size={20} color="var(--cyan)" />,
  pr: <Trophy size={20} color="var(--accent)" />,
};

const CONFETTI_COLORS = ['#c8ff2e', '#5ee6ff', '#a78bfa', '#ff9f43', '#ff6bb5'];

function Confetti() {
  const pieces = Array.from({ length: 60 }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    delay: `${Math.random() * 0.5}s`,
    bg: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }));
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i key={i} style={{ left: p.left, background: p.bg, animationDelay: p.delay }} />
      ))}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confetti, setConfetti] = useState(0);

  const show = useCallback(({ type = 'info', title, message, confetti: party = false, timeout = 4200 }) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, type, title, message }]);
    if (party) {
      setConfetti((c) => c + 1);
      setTimeout(() => setConfetti((c) => Math.max(0, c - 1)), 2200);
    }
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), timeout);
  }, []);

  const value = useMemo(
    () => ({
      show,
      success: (message, title = 'Done') => show({ type: 'success', title, message }),
      error: (message, title = 'Something went wrong') => show({ type: 'error', title, message }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {confetti > 0 && <Confetti />}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {ICONS[t.type] || ICONS.info}
            <div>
              <b>{t.title}</b>
              <span>{t.message}</span>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
