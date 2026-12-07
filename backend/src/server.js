const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const { testDbConnection } = require('./config/db');
const { registerSocketHandlers } = require('./sockets');
const healthRoutes = require('./routes/health.routes');
const sessionsRoutes = require('./routes/sessions.routes');
const menuRoutes = require('./routes/menu.routes');
const ordersRoutes = require('./routes/orders.routes');
const serviceRequestsRoutes = require('./routes/service-requests.routes');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST', 'PATCH'],
  },
});

app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json());
app.set('io', io);

app.use('/api/v1', healthRoutes);
app.use('/api/v1', sessionsRoutes);
app.use('/api/v1', menuRoutes);
app.use('/api/v1', ordersRoutes);
app.use('/api/v1', serviceRequestsRoutes);

registerSocketHandlers(io);

const PORT = Number(process.env.PORT) || 4000;

async function startServer() {
  try {
    await testDbConnection();
    server.listen(PORT, () => {
      console.log(`Backend server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Startup failed due to database error:', err.message);
    process.exit(1);
  }
}

startServer();
