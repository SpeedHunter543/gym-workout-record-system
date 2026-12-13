import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { API_BASE } from '../api';

// Where the Socket.IO server lives. Defaults to the API base / same origin.
// On Vercel the API runs as serverless functions, which cannot hold WebSockets,
// so set VITE_SOCKET_URL to a long-running API (e.g. Render) for live updates.
const SOCKET_URL = ((import.meta.env && import.meta.env.VITE_SOCKET_URL) || API_BASE || '').replace(/\/$/, '');

const SocketContext = createContext({ socket: null, connected: false, online: [], activity: [] });

/**
 * Opens one authenticated Socket.IO connection per logged-in browser tab and
 * exposes live presence + the activity feed to the whole app.
 */
export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const toast = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState([]);
  const [activity, setActivity] = useState([]);
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const userIdRef = useRef(null);
  userIdRef.current = user?._id;

  useEffect(() => {
    if (!token) return undefined;
    const opts = { auth: { token }, transports: ['websocket', 'polling'], reconnectionAttempts: 5, timeout: 8000 };
    const s = SOCKET_URL ? io(SOCKET_URL, opts) : io(opts);
    setSocket(s);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('presence', setOnline);
    s.on('activity', (item) => {
      setActivity((prev) => [item, ...prev.filter((p) => p._id !== item._id)].slice(0, 40));
      if (String(item.user) !== String(userIdRef.current) && item.type !== 'join') {
        toastRef.current.show({ type: item.type === 'pr' ? 'pr' : 'info', title: 'Live', message: item.message });
      }
    });
    s.on('highfive', ({ from }) => {
      toastRef.current.show({ type: 'pr', title: '🙌 High five!', message: `${from} sent you a high five`, confetti: true });
    });
    return () => {
      s.close();
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  return (
    <SocketContext.Provider value={{ socket, connected, online, activity, setActivity }}>{children}</SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);

/** Subscribe to a socket event for the lifetime of a component. */
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}
