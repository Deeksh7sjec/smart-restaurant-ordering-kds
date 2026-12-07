const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

function parseJsonSafe(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// POST /api/v1/orders
// Body: { sessionId, placedByLabel?, items: [{ menuItemId, quantity, variantCode?, spiceLevel?, notes? }] }
router.post('/orders', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const sessionId = String(req.body?.sessionId || '').trim();
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const placedByLabel = req.body?.placedByLabel ? String(req.body.placedByLabel).trim() : null;

    if (!sessionId || rawItems.length === 0) {
      return res.status(400).json({ message: 'sessionId and non-empty items array are required' });
    }

    await connection.beginTransaction();

    const [sessions] = await connection.query(
      `SELECT ts.id, ts.table_id, ts.status, rt.table_number, rt.zone_name
       FROM table_sessions ts
       JOIN restaurant_tables rt ON rt.id = ts.table_id
       WHERE ts.id = ? AND ts.status = 'ACTIVE'`,
      [sessionId]
    );

    if (sessions.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Active table session not found' });
    }

    const session = sessions[0];
    const itemIds = [...new Set(rawItems.map((i) => Number(i.menuItemId)).filter(Boolean))];

    if (itemIds.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Valid menuItemId values are required' });
    }

    const placeholders = itemIds.map(() => '?').join(',');
    const [menuRows] = await connection.query(
      `SELECT
         mi.id,
         mi.name,
         mi.base_price,
         mi.is_available,
         mi.station_id,
         ks.code AS station_code,
         ks.name AS station_name,
         mi.variants
       FROM menu_items mi
       LEFT JOIN kitchen_stations ks ON ks.id = mi.station_id
       WHERE mi.id IN (${placeholders})`,
      itemIds
    );

    const menuMap = new Map(menuRows.map((row) => [Number(row.id), row]));

    let subtotalAmount = 0;
    const preparedItems = [];

    for (const reqItem of rawItems) {
      const menuItem = menuMap.get(Number(reqItem.menuItemId));
      const qty = Math.max(1, Number(reqItem.quantity) || 1);

      if (!menuItem || !menuItem.is_available) {
        await connection.rollback();
        return res.status(400).json({
          message: `Menu item ${reqItem.menuItemId} is unavailable or does not exist`,
        });
      }

      const variants = parseJsonSafe(menuItem.variants, []);
      const matchedVariant = reqItem.variantCode
        ? variants.find((v) => String(v.code).toUpperCase() === String(reqItem.variantCode).toUpperCase())
        : null;

      const priceDelta = matchedVariant ? Number(matchedVariant.price_delta) || 0 : 0;
      const unitPrice = Number(menuItem.base_price) + priceDelta;
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotalAmount += lineTotal;

      const noteParts = [];
      if (reqItem.spiceLevel !== undefined && reqItem.spiceLevel !== null && reqItem.spiceLevel !== '') {
        noteParts.push(`Spice:${reqItem.spiceLevel}`);
      }
      if (reqItem.notes) {
        noteParts.push(String(reqItem.notes).trim());
      }

      preparedItems.push({
        menu_item_id: menuItem.id,
        item_name: menuItem.name,
        station_id: menuItem.station_id,
        station_code: menuItem.station_code || 'GENERAL',
        station_name: menuItem.station_name || 'Kitchen',
        selected_variant: matchedVariant ? matchedVariant.code : (reqItem.variantCode || null),
        variant_label: matchedVariant ? matchedVariant.label : null,
        quantity: qty,
        unit_price: unitPrice,
        line_total: lineTotal,
        custom_notes: noteParts.length ? noteParts.join(' | ') : null,
        kds_status: 'QUEUED',
      });
    }

    subtotalAmount = Number(subtotalAmount.toFixed(2));

    const [orderInsert] = await connection.query(
      `INSERT INTO orders (session_id, table_id, placed_by_label, status, subtotal_amount, discount_amount)
       VALUES (?, ?, ?, 'PENDING_APPROVAL', ?, 0.00)`,
      [session.id, session.table_id, placedByLabel, subtotalAmount]
    );

    const orderId = orderInsert.insertId;
    const insertedItems = [];

    for (const item of preparedItems) {
      const [itemInsert] = await connection.query(
        `INSERT INTO order_items (
           order_id, menu_item_id, station_id, quantity, selected_variant, unit_price, line_total, custom_notes, kds_status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.menu_item_id,
          item.station_id,
          item.quantity,
          item.selected_variant,
          item.unit_price,
          item.line_total,
          item.custom_notes,
          item.kds_status,
        ]
      );

      insertedItems.push({
        id: itemInsert.insertId,
        order_id: orderId,
        ...item,
      });
    }

    await connection.commit();

    const orderPayload = {
      id: orderId,
      sessionId: session.id,
      tableId: session.table_id,
      tableNumber: session.table_number,
      zoneName: session.zone_name,
      placedByLabel,
      status: 'PENDING_APPROVAL',
      subtotalAmount,
      items: insertedItems,
    };

    const io = req.app.get('io');
    if (io) {
      io.to('floor:staff').emit('order:pending_approval', orderPayload);
      io.to(`table:${session.id}`).emit('order:created', orderPayload);
    }

    return res.status(201).json({ order: orderPayload });
  } catch (err) {
    await connection.rollback();
    console.error('Failed to create order:', err.message);
    return res.status(500).json({ message: 'Failed to submit order', error: err.message });
  } finally {
    connection.release();
  }
});

// GET /api/v1/orders?status=PENDING_APPROVAL&sessionId=...
router.get('/orders', async (req, res) => {
  try {
    const { status, sessionId } = req.query;
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('o.status = ?');
      params.push(String(status).trim().toUpperCase());
    }
    if (sessionId) {
      conditions.push('o.session_id = ?');
      params.push(String(sessionId).trim());
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [orders] = await pool.query(
      `SELECT o.*, rt.table_number, rt.zone_name
       FROM orders o
       JOIN restaurant_tables rt ON rt.id = o.table_id
       ${whereClause}
       ORDER BY o.created_at DESC, o.id DESC`,
      params
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const placeholders = orderIds.map(() => '?').join(',');

    const [items] = await pool.query(
      `SELECT
         oi.*,
         mi.name AS item_name,
         ks.code AS station_code,
         ks.name AS station_name
       FROM order_items oi
       JOIN menu_items mi ON mi.id = oi.menu_item_id
       LEFT JOIN kitchen_stations ks ON ks.id = oi.station_id
       WHERE oi.order_id IN (${placeholders})
       ORDER BY oi.id ASC`,
      orderIds
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) {
        itemsByOrder.set(item.order_id, []);
      }
      itemsByOrder.get(item.order_id).push(item);
    }

    const hydrated = orders.map((order) => ({
      ...order,
      subtotal_amount: Number(order.subtotal_amount),
      discount_amount: Number(order.discount_amount),
      items: itemsByOrder.get(order.id) || [],
    }));

    return res.json({ orders: hydrated });
  } catch (err) {
    console.error('Failed to fetch orders:', err.message);
    return res.status(500).json({ message: 'Failed to load orders' });
  }
});

// PATCH /api/v1/orders/:orderId/approve
router.patch('/orders/:orderId/approve', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const orderId = Number(req.params.orderId);
    const staffId = req.body?.staffId ? Number(req.body.staffId) : null;

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ message: 'Invalid orderId' });
    }

    await connection.beginTransaction();

    const [orders] = await connection.query(
      `SELECT o.*, rt.table_number, rt.zone_name
       FROM orders o
       JOIN restaurant_tables rt ON rt.id = o.table_id
       WHERE o.id = ? FOR UPDATE`,
      [orderId]
    );

    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    await connection.query(
      "UPDATE orders SET status = 'IN_KITCHEN', approved_by_staff_id = ?, approved_at = NOW() WHERE id = ?",
      [staffId, orderId]
    );

    await connection.query(
      "UPDATE order_items SET kds_status = 'QUEUED', prep_started_at = NOW() WHERE order_id = ?",
      [orderId]
    );

    const [items] = await connection.query(
      `SELECT
         oi.*,
         mi.name AS item_name,
         mi.prep_seconds,
         ks.code AS station_code,
         ks.name AS station_name,
         ks.target_prep_seconds,
         ks.warning_prep_seconds
       FROM order_items oi
       JOIN menu_items mi ON mi.id = oi.menu_item_id
       LEFT JOIN kitchen_stations ks ON ks.id = oi.station_id
       WHERE oi.order_id = ?
       ORDER BY oi.id ASC`,
      [orderId]
    );

    await connection.commit();

    const byStation = new Map();
    for (const item of items) {
      const code = (item.station_code || 'GENERAL').toUpperCase();
      if (!byStation.has(code)) {
        byStation.set(code, []);
      }
      byStation.get(code).push(item);
    }

    const io = req.app.get('io');
    if (io) {
      for (const [stationCode, stationItems] of byStation.entries()) {
        io.to(`kds:${stationCode}`).emit('kds:ticket_received', {
          orderId: order.id,
          sessionId: order.session_id,
          tableId: order.table_id,
          tableNumber: order.table_number,
          zoneName: order.zone_name,
          stationCode,
          items: stationItems,
          createdAt: order.created_at,
        });
      }

      io.to(`table:${order.session_id}`).emit('order:approved', {
        orderId: order.id,
        status: 'IN_KITCHEN',
        items,
      });

      io.to('floor:staff').emit('order:approved', {
        orderId: order.id,
        tableNumber: order.table_number,
        status: 'IN_KITCHEN',
      });
    }

    return res.json({
      order: {
        ...order,
        status: 'IN_KITCHEN',
        approved_by_staff_id: staffId,
        items,
      },
      routedStations: [...byStation.keys()],
    });
  } catch (err) {
    await connection.rollback();
    console.error('Failed to approve order:', err.message);
    return res.status(500).json({ message: 'Failed to approve order', error: err.message });
  } finally {
    connection.release();
  }
});

// PATCH /api/v1/kds/items/:orderItemId/status
// Body: { status: "QUEUED" | "PREPARING" | "READY" | "SERVED" | "CANCELLED" }
router.patch('/kds/items/:orderItemId/status', async (req, res) => {
  try {
    const orderItemId = Number(req.params.orderItemId);
    const nextStatus = String(req.body?.status || '').trim().toUpperCase();
    const allowedStatuses = ['QUEUED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'];

    if (!Number.isInteger(orderItemId) || orderItemId <= 0) {
      return res.status(400).json({ message: 'Invalid orderItemId' });
    }
    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}`,
      });
    }

    const [rows] = await pool.query(
      `SELECT
         oi.*,
         o.session_id,
         o.table_id,
         rt.table_number,
         mi.name AS item_name,
         ks.code AS station_code
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN restaurant_tables rt ON rt.id = o.table_id
       JOIN menu_items mi ON mi.id = oi.menu_item_id
       LEFT JOIN kitchen_stations ks ON ks.id = oi.station_id
       WHERE oi.id = ?`,
      [orderItemId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Order item not found' });
    }

    const current = rows[0];
    let timestampSql = '';
    if (nextStatus === 'PREPARING') timestampSql = ', prep_started_at = COALESCE(prep_started_at, NOW())';
    if (nextStatus === 'READY') timestampSql = ', ready_at = NOW()';
    if (nextStatus === 'SERVED') timestampSql = ', served_at = NOW()';

    await pool.query(
      `UPDATE order_items SET kds_status = ?${timestampSql} WHERE id = ?`,
      [nextStatus, orderItemId]
    );

    const payload = {
      orderItemId,
      orderId: current.order_id,
      sessionId: current.session_id,
      tableNumber: current.table_number,
      itemName: current.item_name,
      stationCode: current.station_code || 'GENERAL',
      status: nextStatus,
    };

    const io = req.app.get('io');
    if (io) {
      io.to(`kds:${payload.stationCode}`).emit('kds:item_updated', payload);
      io.to(`table:${current.session_id}`).emit('kds:item_updated', payload);
      io.to('floor:staff').emit('kds:item_updated', payload);
    }

    return res.json({ item: payload });
  } catch (err) {
    console.error('Failed to update KDS item status:', err.message);
    return res.status(500).json({ message: 'Failed to update item status', error: err.message });
  }
});

module.exports = router;
