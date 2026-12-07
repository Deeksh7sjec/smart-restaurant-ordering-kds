const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({ status: 'ok', database: rows[0].ok === 1 });
  } catch (err) {
    console.error('Health check failed:', err.message);
    res.status(500).json({ status: 'error', message: 'Database connection failed' });
  }
});

router.get('/tables', async (req, res) => {
  try {
    const [tables] = await pool.query(
      `SELECT id, table_number, zone_name, capacity, pos_x, pos_y, width, height, shape, status
       FROM restaurant_tables
       ORDER BY id ASC`
    );
    res.json({ tables });
  } catch (err) {
    console.error('Failed to fetch tables:', err.message);
    res.status(500).json({ message: 'Failed to load restaurant tables' });
  }
});

module.exports = router;
