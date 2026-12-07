function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    // Guest PWA joins its table session room
    socket.on('join:table', ({ sessionId } = {}) => {
      if (!sessionId) return;
      const room = `table:${sessionId}`;
      socket.join(room);
      socket.emit('joined:room', { room });
    });

    // Floor staff / waiter app joins floor-wide operational updates
    socket.on('join:floor', () => {
      socket.join('floor:staff');
      socket.emit('joined:room', { room: 'floor:staff' });
    });

    // Kitchen Display System (KDS) joins a specific station (e.g. GRILL, FRYER, BEV)
    socket.on('join:kds', ({ stationCode } = {}) => {
      const code = String(stationCode || '').trim().toUpperCase();
      if (!code) return;
      const room = `kds:${code}`;
      socket.join(room);
      socket.emit('joined:room', { room });
    });
  });
}

module.exports = { registerSocketHandlers };
