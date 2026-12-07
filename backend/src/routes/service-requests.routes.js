const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

router.post('/service-requests', async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || '').trim();
    const requestType = String(req.body?.requestType || 'WAITER_CALL').trim().toUpperCase();
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;

    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }

    const allowedTypes = ['WATER', 'BILL', 'WAITER_CALL', 'CLEANING', 'OTHER'];
    if (!allowedTypes.includes(requestType)) {
      return res.status(400).json({
        message: `Invalid requestType. Allowed values: ${allowedTypes.join(', ')}`,
      });
    }

    const [sessions] = await pool.query(
      `SELECT ts.id, ts.table_id, ts.status, rt.table_number, rt.zone_name
       FROM table_sessions ts
       JOIN restaurant_tables rt ON rt.id = ts.table_id
       WHERE ts.id = ? AND ts.status = 'ACTIVE'`,
      [sessionId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({ message: 'Active table session not found' });
    }

    const session = sessions[0];

    const [insertResult] = await pool.query(
      `INSERT INTO service_requests (session_id, table_id, request_type, notes, status)
       VALUES (?, ?, ?, ?, 'OPEN')`,
      [session.id, session.table_id, requestType, notes]
    );

    const [rows] = await pool.query(
      `SELECT sr.*, rt.table_number, rt.zone_name
       FROM service_requests sr
       JOIN restaurant_tables rt ON rt.id = sr.table_id
       WHERE sr.id = ?`,
      [insertResult.insertId]
    );

    const requestRecord = rows[0] || {
      id: insertResult.insertId,
      session_id: session.id,
      table_id: session.table_id,
      table_number: session.table_number,
      zone_name: session.zone_name,
      request_type: requestType,
      notes,
      status: 'OPEN',
    };

    const alertPayload = {
      id: requestRecord.id,
      sessionId: session.id,
      tableId: session.table_id,
      tableNumber: session.table_number,
      zoneName: session.zone_name,
      requestType,
      notes,
      status: requestRecord.status || 'OPEN',
      createdAt: requestRecord.created_at || new Date().toISOString(),
    };

    const io = req.app.get('io');
    if (io) {
      io.to('floor:staff').emit('service:request_alert', alertPayload);
      io.to(`table:${session.id}`).emit('service:request_created', alertPayload);
    }

    return res.status(201).json({ serviceRequest: alertPayload });
  } catch (err) {
    console.error('Failed to create service request:', err.message);
    return res.status(500).json({
      message: 'Failed to submit service request',
      error: err.message,
    });
  }
});

router.get('/service-requests', async (req, res) => {
  try {
    const statusFilter = req.query?.status ? String(req.query.status).trim().toUpperCase() : null;
    const params = [];
    let sql = `
      SELECT sr.*, rt.table_number, rt.zone_name
      FROM service_requests sr
      JOIN restaurant_tables rt ON rt.id = sr.table_id
    `;

    if (statusFilter) {
      sql += ' WHERE sr.status = ?';
      params.push(statusFilter);
    }

    sql += ' ORDER BY sr.created_at DESC, sr.id DESC';

    const [requests] = await pool.query(sql, params);
    return res.json({ serviceRequests: requests });
  } catch (err) {
    console.error('Failed to fetch service requests:', err.message);
    return res.status(500).json({ message: 'Failed to load service requests', error: err.message });
  }
});

router.patch('/service-requests/:requestId/acknowledge', async (req, res) => {
  try {
    const requestId = Number(req.params.requestId);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ message: 'Invalid requestId' });
    }

    const [rows] = await pool.query(
      `SELECT sr.*, rt.table_number, rt.zone_name
       FROM service_requests sr
       JOIN restaurant_tables rt ON rt.id = sr.table_id
       WHERE sr.id = ?`,
      [requestId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Service request not found' });
    }

    const current = rows[0];
    await pool.query("UPDATE service_requests SET status = 'ACKNOWLEDGED' WHERE id = ?", [requestId]);

    const payload = {
      id: requestId,
      sessionId: current.session_id,
      tableId: current.table_id,
      tableNumber: current.table_number,
      zoneName: current.zone_name,
      requestType: current.request_type,
      status: 'ACKNOWLEDGED',
    };

    const io = req.app.get('io');
    if (io) {
      io.to('floor:staff').emit('service:request_resolved', payload);
      io.to(`table:${current.session_id}`).emit('service:request_resolved', payload);
    }

    return res.json({ serviceRequest: payload });
  } catch (err) {
    console.error('Failed to acknowledge service request:', err.message);
    return res.status(500).json({ message: 'Failed to update service request', error: err.message });
  }
});

module.exports = router;
