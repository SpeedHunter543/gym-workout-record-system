const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config');
const corsOrigin = require('./cors');

let io = null;
// userId -> { name, sockets }
const online = new Map();

function presenceList() {
  return [...online.entries()].map(([id, v]) => ({ id, name: v.name }));
}

function init(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: corsOrigin, credentials: true },
  });

  // Only authenticated users may open a socket.
  io.use((socket, next) => {
    try {
      const { token } = socket.handshake.auth || {};
      const payload = jwt.verify(token, config.jwtSecret);
      socket.user = { id: payload.sub, name: payload.name };
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, name } = socket.user;
    socket.join(`user:${id}`);

    const entry = online.get(id) || { name, sockets: 0 };
    entry.sockets += 1;
    online.set(id, entry);
    io.emit('presence', presenceList());

    // Lightweight "high five" interaction between members.
    socket.on('highfive', (toUserId) => {
      if (typeof toUserId !== 'string') return;
      io.to(`user:${toUserId}`).emit('highfive', { from: name });
    });

    socket.on('disconnect', () => {
      const e = online.get(id);
      if (!e) return;
      e.sockets -= 1;
      if (e.sockets <= 0) online.delete(id);
      io.emit('presence', presenceList());
    });
  });

  return io;
}

/** Broadcast to every connected client. Safe no-op when sockets are not initialised (tests). */
function broadcast(event, payload) {
  if (io) io.emit(event, payload);
}

/** Send to every open tab/device of a single user. */
function toUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

function close() {
  if (io) io.close();
  io = null;
  online.clear();
}

module.exports = { init, broadcast, toUser, close, presenceList };
