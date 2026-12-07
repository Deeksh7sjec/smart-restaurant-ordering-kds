const { io } = require('socket.io-client');

const SESSION_ID = process.env.SESSION_ID || 'fed6aa86-13a6-4057-bfca-7891b26f0606';
const STATION_CODE = process.env.STATION_CODE || 'GRILL';

const socket = io('http://localhost:4000', {
  transports: ['websocket', 'polling'],
});

socket.on('connect', () => {
  console.log('Connected to Socket.io:', socket.id);
  socket.emit('join:kds', { stationCode: STATION_CODE });
  socket.emit('join:table', { sessionId: SESSION_ID });
  socket.emit('join:floor');
});

socket.on('joined:room', (data) => {
  console.log('Joined room:', data.room);
});

socket.on('kds:ticket_received', (payload) => {
  console.log('\n[EVENT kds:ticket_received]', JSON.stringify(payload, null, 2));
});

socket.on('kds:item_updated', (payload) => {
  console.log('\n[EVENT kds:item_updated]', JSON.stringify(payload, null, 2));
});
