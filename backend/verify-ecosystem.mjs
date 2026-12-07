import { io } from 'socket.io-client';

const API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';
const HEALTH_URL = process.env.HEALTH_URL || `${API_BASE}/health`;
const SOCKET_URL = process.env.SOCKET_URL || 'http://localhost:4000';

async function checkEndpoint(name, url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${name} failed with status ${res.status}`);
  }
  const data = await res.json();
  console.log(`[OK] ${name} -> ${res.status}`);
  return data;
}

function checkSocketRooms() {
  return new Promise((resolve, reject) => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      timeout: 5000,
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connection timed out'));
    }, 5000);

    socket.on('connect', () => {
      console.log(`[OK] Socket connected (${socket.id})`);
      socket.emit('join:table', { tableCode: 'T-01' });
      socket.emit('join:floor');
      socket.emit('join:kds');

      setTimeout(() => {
        clearTimeout(timer);
        console.log('[OK] Emitted join:table, join:floor, and join:kds');
        socket.disconnect();
        resolve();
      }, 300);
    });

    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(new Error(`Socket connect_error: ${err.message}`));
    });
  });
}

async function run() {
  await checkEndpoint('GET /api/v1/health', HEALTH_URL);
  const menu = await checkEndpoint('GET /menu', `${API_BASE}/menu`);
  console.log(`     Menu payload keys: ${menu && typeof menu === 'object' ? Object.keys(menu).join(', ') : typeof menu}`);
  await checkEndpoint('GET /orders', `${API_BASE}/orders`);
  await checkEndpoint('GET /service-requests', `${API_BASE}/service-requests`);
  await checkSocketRooms();
  console.log('\nAll backend REST & Socket.IO checks passed.');
}

run().catch((err) => {
  console.error('[FAIL]', err.message);
  process.exitCode = 1;
});
