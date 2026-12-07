const crypto = require('crypto');
const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

router.post('/sessions/join', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const rawTableNumber = (req.body?.tableNumber || '').trim().toUpperCase();
    if (!rawTableNumber) {
      return res.status(400).json({ message: 'tableNumber is required' });
    }

    await connection.beginTransaction();

    const [tables] = await connection.query(
      'SELECT id, table_number, zone_name, capacity, status FROM restaurant_tables WHERE UPPER(table_number) = ? FOR UPDATE',
      [rawTableNumber]
    );

    if (tables.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: `Table ${rawTableNumber} not found` });
    }

    const table = tables[0];

    const [existingSessions] = await connection.query(
      "SELECT * FROM table_sessions WHERE table_id = ? AND status = 'ACTIVE' ORDER BY started_at DESC LIMIT 1",
      [table.id]
    );

    let session = existingSessions[0];
    let joinedExisting = false;

    if (session) {
      joinedExisting = true;
      await connection.query(
        'UPDATE table_sessions SET guest_count = guest_count + 1 WHERE id = ?',
        [session.id]
      );
      const [updatedRows] = await connection.query(
        'SELECT * FROM table_sessions WHERE id = ?',
        [session.id]
      );
      session = updatedRows[0];
    } else {
      const sessionId = crypto.randomUUID();
      const sessionPin = String(crypto.randomInt(1000, 10000));

      await connection.query(
        `INSERT INTO table_sessions (id, table_id, session_pin, guest_count, status)
         VALUES (?, ?, ?, 1, 'ACTIVE')`,
        [sessionId, table.id, sessionPin]
      );

      await connection.query(
        "UPDATE restaurant_tables SET status = 'OCCUPIED' WHERE id = ?",
        [table.id]
      );

      const [createdRows] = await connection.query(
        'SELECT * FROM table_sessions WHERE id = ?',
        [sessionId]
      );
      session = createdRows[0];
    }

    await connection.commit();

    const io = req.app.get('io');
    if (io) {
      io.to('floor:staff').emit('table:session_active', {
        tableId: table.id,
        tableNumber: table.table_number,
        sessionId: session.id,
        joinedExisting,
      });
    }

    return res.status(joinedExisting ? 200 : 201).json({
      joinedExisting,
      table: {
        id: table.id,
        tableNumber: table.table_number,
        zoneName: table.zone_name,
        capacity: table.capacity,
        status: 'OCCUPIED',
      },
      session,
      socketRoom: `table:${session.id}`,
    });
  } catch (err) {
    await connection.rollback();
    console.error('Failed to join table session:', err.message);
    return res.status(500).json({ message: 'Failed to start or join table session', error: err.message });
  } finally {
    connection.release();
  }
});

router.get('/sessions/:sessionId', async (req, res) => {
  try {
    const sessionId = String(req.params.sessionId || '').trim();
    if (!sessionId) {
      return res.status(400).json({ message: 'Invalid sessionId' });
    }

    const [rows] = await pool.query(
      `SELECT ts.*, rt.table_number, rt.zone_name, rt.capacity, rt.status AS table_status
       FROM table_sessions ts
       JOIN restaurant_tables rt ON rt.id = ts.table_id
       WHERE ts.id = ?`,
      [sessionId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Table session not found' });
    }

    return res.json({ session: rows[0] });
  } catch (err) {
    console.error('Failed to fetch session:', err.message);
    return res.status(500).json({ message: 'Failed to load table session' });
  }
});

router.patch('/sessions/:sessionId/close', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const sessionId = String(req.params.sessionId || '').trim();
    if (!sessionId) {
      return res.status(400).json({ message: 'Invalid sessionId' });
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT ts.*, rt.table_number, rt.zone_name
       FROM table_sessions ts
       JOIN restaurant_tables rt ON rt.id = ts.table_id
       WHERE ts.id = ? FOR UPDATE`,
      [sessionId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Table session not found' });
    }

    const currentSession = rows[0];

    if (currentSession.status !== 'CLOSED') {
      await connection.query(
        "UPDATE table_sessions SET status = 'CLOSED', closed_at = NOW() WHERE id = ?",
        [sessionId]
      );
    }

    // Free the table only if no other ACTIVE session exists on this table
    const [activeOther] = await connection.query(
      "SELECT id FROM table_sessions WHERE table_id = ? AND status = 'ACTIVE' AND id != ? LIMIT 1",
      [currentSession.table_id, sessionId]
    );

    const nextTableStatus = activeOther.length > 0 ? 'OCCUPIED' : 'AVAILABLE';
    await connection.query(
      'UPDATE restaurant_tables SET status = ? WHERE id = ?',
      [nextTableStatus, currentSession.table_id]
    );

    const [updatedRows] = await connection.query(
      `SELECT ts.*, rt.table_number, rt.zone_name, rt.status AS table_status
       FROM table_sessions ts
       JOIN restaurant_tables rt ON rt.id = ts.table_id
       WHERE ts.id = ?`,
      [sessionId]
    );

    await connection.commit();

    const closedSession = updatedRows[0];
    const eventPayload = {
      sessionId: closedSession.id,
      tableId: closedSession.table_id,
      tableNumber: closedSession.table_number,
      status: closedSession.status,
      closedAt: closedSession.closed_at,
      tableStatus: closedSession.table_status,
    };

    const io = req.app.get('io');
    if (io) {
      io.to(`table:${closedSession.id}`).emit('table:session_closed', eventPayload);
      io.to('floor:staff').emit('table:session_closed', eventPayload);
    }

    return res.json({ session: closedSession });
  } catch (err) {
    await connection.rollback();
    console.error('Failed to close table session:', err.message);
    return res.status(500).json({ message: 'Failed to close table session', error: err.message });
  } finally {
    connection.release();
  }
});

module.exports = router;
