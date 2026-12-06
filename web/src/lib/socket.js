// One Socket.IO client per page. Remembers the rooms it joined and joins them again after a
// reconnect (the join answer carries the current state, so it doubles as the catch-up).
import { io } from 'socket.io-client';

export function createSocket({ as, staffId } = {}) {
  const socket = io({
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    auth: as === 'admin' ? { as: 'admin' } : staffId ? { staffId: Number(staffId) } : {},
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  const rooms = new Map(); // room -> { payload, onJoin }
  socket.joinRoom = (room, extra = {}, onJoin) => {
    rooms.set(room, { payload: { room, ...extra }, onJoin });
    if (socket.connected) socket.emit('join', { room, ...extra }, (ack) => onJoin?.(ack));
  };
  socket.leaveRoom = (room) => {
    rooms.delete(room);
    if (socket.connected) socket.emit('leave', { room });
  };
  socket.on('connect', () => {
    for (const { payload, onJoin } of rooms.values()) socket.emit('join', payload, (ack) => onJoin?.(ack));
  });
  return socket;
}
