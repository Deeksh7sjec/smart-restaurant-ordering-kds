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

router.get('/menu', async (req, res) => {
  try {
    const { categoryId, veg, maxSpice, excludeAllergen } = req.query;

    const [categories] = await pool.query(
      'SELECT id, name, sort_order, is_active FROM menu_categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
    );

    const [stations] = await pool.query(
      'SELECT id, code, name, target_prep_seconds, warning_prep_seconds, is_active FROM kitchen_stations WHERE is_active = 1 ORDER BY id ASC'
    );

    let sql = `
      SELECT
        mi.id,
        mi.category_id,
        mc.name AS category_name,
        mi.station_id,
        ks.code AS station_code,
        ks.name AS station_name,
        mi.name,
        mi.description,
        mi.image_url,
        mi.base_price,
        mi.spice_level,
        mi.is_vegetarian,
        mi.allergens,
        mi.variants,
        mi.prep_seconds,
        mi.is_available
      FROM menu_items mi
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      LEFT JOIN kitchen_stations ks ON ks.id = mi.station_id
      WHERE mi.is_available = 1
    `;
    const params = [];

    if (categoryId) {
      sql += ' AND mi.category_id = ?';
      params.push(Number(categoryId));
    }

    if (veg === 'true' || veg === '1') {
      sql += ' AND mi.is_vegetarian = 1';
    }

    if (maxSpice !== undefined && maxSpice !== '') {
      sql += ' AND mi.spice_level <= ?';
      params.push(Number(maxSpice));
    }

    sql += ' ORDER BY mc.sort_order ASC, mi.id ASC';

    const [rawItems] = await pool.query(sql, params);

    const excludedTag = (excludeAllergen || '').trim().toUpperCase();

    const items = rawItems
      .map((row) => {
        const allergens = parseJsonSafe(row.allergens, { tags: [], spice_scale_max: 3 });
        const variants = parseJsonSafe(row.variants, []);
        return {
          ...row,
          base_price: Number(row.base_price),
          is_vegetarian: Boolean(row.is_vegetarian),
          is_available: Boolean(row.is_available),
          allergens,
          variants,
        };
      })
      .filter((item) => {
        if (!excludedTag) return true;
        const tags = Array.isArray(item.allergens?.tags)
          ? item.allergens.tags.map((t) => String(t).toUpperCase())
          : [];
        return !tags.includes(excludedTag);
      });

    return res.json({
      categories,
      stations,
      items,
    });
  } catch (err) {
    console.error('Failed to fetch menu:', err.message);
    return res.status(500).json({ message: 'Failed to fetch menu items' });
  }
});

router.get('/deals', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        id,
        title,
        description,
        discount_type,
        discount_value,
        applicable_items,
        valid_from,
        valid_until,
        is_active
      FROM deals_combos
      WHERE is_active = 1
        AND (valid_from IS NULL OR valid_from <= NOW())
        AND (valid_until IS NULL OR valid_until >= NOW())
      ORDER BY id ASC`
    );

    const deals = rows.map((deal) => ({
      ...deal,
      discount_value: Number(deal.discount_value),
      is_active: Boolean(deal.is_active),
      applicable_items: parseJsonSafe(deal.applicable_items, []),
    }));

    return res.json({ deals });
  } catch (err) {
    console.error('Failed to fetch deals:', err.message);
    return res.status(500).json({ message: 'Failed to fetch deals and combos' });
  }
});

module.exports = router;
