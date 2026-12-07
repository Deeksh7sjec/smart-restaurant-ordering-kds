USE smart_restaurant_db;

INSERT INTO kitchen_stations (code, name, target_prep_seconds, warning_prep_seconds, is_active)
VALUES
  ('GRILL', 'Grill & Tandoor', 900, 600, 1),
  ('FRYER', 'Fryer & Crispy', 600, 420, 1),
  ('COLD_BAR', 'Salads, Wraps & Cold Bar', 480, 300, 1),
  ('BEV', 'Beverages & Shakes', 240, 150, 1),
  ('DESSERT', 'Desserts & Bakery', 360, 240, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  target_prep_seconds = VALUES(target_prep_seconds),
  warning_prep_seconds = VALUES(warning_prep_seconds),
  is_active = VALUES(is_active);

INSERT INTO menu_categories (name, sort_order, is_active)
SELECT 'Starters & Small Plates', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM menu_categories WHERE name = 'Starters & Small Plates');

INSERT INTO menu_categories (name, sort_order, is_active)
SELECT 'Mains & Bowls', 2, 1
WHERE NOT EXISTS (SELECT 1 FROM menu_categories WHERE name = 'Mains & Bowls');

INSERT INTO menu_categories (name, sort_order, is_active)
SELECT 'Wraps & Light Bites', 3, 1
WHERE NOT EXISTS (SELECT 1 FROM menu_categories WHERE name = 'Wraps & Light Bites');

INSERT INTO menu_categories (name, sort_order, is_active)
SELECT 'Beverages & Coolers', 4, 1
WHERE NOT EXISTS (SELECT 1 FROM menu_categories WHERE name = 'Beverages & Coolers');

INSERT INTO menu_categories (name, sort_order, is_active)
SELECT 'Desserts', 5, 1
WHERE NOT EXISTS (SELECT 1 FROM menu_categories WHERE name = 'Desserts');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Starters & Small Plates' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'GRILL' LIMIT 1),
  'Smoky Charred Paneer Tikka',
  'Paneer cubes marinated in hung curd, Kashmiri chili, and roasted cumin, cooked over live flame.',
  NULL,
  240.00,
  2,
  1,
  JSON_OBJECT('tags', JSON_ARRAY('DAIRY', 'MUSTARD'), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'HALF', 'label', 'Half (6 pcs)', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(1, 2, 3)),
    JSON_OBJECT('code', 'FULL', 'label', 'Full (12 pcs)', 'price_delta', 160.00, 'spice_options', JSON_ARRAY(1, 2, 3))
  ),
  720,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Smoky Charred Paneer Tikka');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Mains & Bowls' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'GRILL' LIMIT 1),
  'Peri-Peri Flame Grilled Chicken Bowl',
  'Char-grilled chicken thigh glazed in house peri-peri butter served with herb rice and slaw.',
  NULL,
  320.00,
  3,
  0,
  JSON_OBJECT('tags', JSON_ARRAY('DAIRY', 'SOY'), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'REGULAR', 'label', 'Regular Bowl', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(1, 2, 3)),
    JSON_OBJECT('code', 'LARGE', 'label', 'Large Bowl', 'price_delta', 90.00, 'spice_options', JSON_ARRAY(2, 3))
  ),
  960,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Peri-Peri Flame Grilled Chicken Bowl');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Starters & Small Plates' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'FRYER' LIMIT 1),
  'Crispy Honey Chili Potatoes',
  'Double-fried potato batons tossed in toasted sesame, chili glaze, and spring onions.',
  NULL,
  190.00,
  2,
  1,
  JSON_OBJECT('tags', JSON_ARRAY('SESAME', 'GLUTEN'), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'SMALL', 'label', 'Small', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(0, 1, 2, 3)),
    JSON_OBJECT('code', 'MEDIUM', 'label', 'Medium', 'price_delta', 60.00, 'spice_options', JSON_ARRAY(0, 1, 2, 3)),
    JSON_OBJECT('code', 'LARGE', 'label', 'Large', 'price_delta', 110.00, 'spice_options', JSON_ARRAY(1, 2, 3))
  ),
  600,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Crispy Honey Chili Potatoes');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Wraps & Light Bites' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'COLD_BAR' LIMIT 1),
  'Crunchy Peanut & Avocado Wrap',
  'Whole-wheat tortilla loaded with smashed avocado, crunchy roasted peanuts, lettuce, and mint yogurt.',
  NULL,
  210.00,
  1,
  1,
  JSON_OBJECT('tags', JSON_ARRAY('PEANUTS', 'GLUTEN', 'DAIRY'), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'STANDARD', 'label', 'Standard Wrap', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(0, 1, 2)),
    JSON_OBJECT('code', 'JUMBO', 'label', 'Jumbo Wrap', 'price_delta', 70.00, 'spice_options', JSON_ARRAY(0, 1, 2))
  ),
  480,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Crunchy Peanut & Avocado Wrap');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Beverages & Coolers' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'BEV' LIMIT 1),
  'Spiced Ginger Mint Cooler',
  'Freshly muddled ginger, garden mint, lime, rock salt, and chilled sparkling water.',
  NULL,
  110.00,
  0,
  1,
  JSON_OBJECT('tags', JSON_ARRAY(), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'MEDIUM', 'label', '300 ml', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(0, 1)),
    JSON_OBJECT('code', 'LARGE', 'label', '500 ml', 'price_delta', 45.00, 'spice_options', JSON_ARRAY(0, 1))
  ),
  240,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Spiced Ginger Mint Cooler');

INSERT INTO menu_items (
  category_id,
  station_id,
  name,
  description,
  image_url,
  base_price,
  spice_level,
  is_vegetarian,
  allergens,
  variants,
  prep_seconds,
  is_available
)
SELECT
  (SELECT id FROM menu_categories WHERE name = 'Desserts' LIMIT 1),
  (SELECT id FROM kitchen_stations WHERE code = 'DESSERT' LIMIT 1),
  'Belgian Dark Chocolate Brownie',
  'Warm fudgy dark chocolate brownie topped with roasted almond praline.',
  NULL,
  165.00,
  0,
  1,
  JSON_OBJECT('tags', JSON_ARRAY('TREE_NUTS', 'DAIRY', 'EGGS', 'GLUTEN'), 'spice_scale_max', 3),
  JSON_ARRAY(
    JSON_OBJECT('code', 'SINGLE', 'label', '1 Slice', 'price_delta', 0.00, 'spice_options', JSON_ARRAY(0)),
    JSON_OBJECT('code', 'WITH_ICE_CREAM', 'label', 'With Vanilla Scoop', 'price_delta', 55.00, 'spice_options', JSON_ARRAY(0))
  ),
  360,
  1
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Belgian Dark Chocolate Brownie');

INSERT INTO deals_combos (
  title,
  description,
  discount_type,
  discount_value,
  applicable_items,
  valid_from,
  valid_until,
  is_active
)
SELECT
  'Quick Bowl & Cooler Combo',
  'Peri-Peri Flame Grilled Chicken Bowl (Regular) + Spiced Ginger Mint Cooler (300 ml).',
  'COMBO_PRICE',
  375.00,
  JSON_ARRAY(
    JSON_OBJECT('item_name', 'Peri-Peri Flame Grilled Chicken Bowl', 'variant_code', 'REGULAR', 'qty', 1),
    JSON_OBJECT('item_name', 'Spiced Ginger Mint Cooler', 'variant_code', 'MEDIUM', 'qty', 1)
  ),
  '2026-01-01 00:00:00',
  '2027-12-31 23:59:59',
  1
WHERE NOT EXISTS (SELECT 1 FROM deals_combos WHERE title = 'Quick Bowl & Cooler Combo');

INSERT INTO deals_combos (
  title,
  description,
  discount_type,
  discount_value,
  applicable_items,
  valid_from,
  valid_until,
  is_active
)
SELECT
  'Table Share Feast',
  'Smoky Charred Paneer Tikka (Half) + Crispy Honey Chili Potatoes (Medium) + 2 Coolers.',
  'PERCENTAGE',
  15.00,
  JSON_ARRAY(
    JSON_OBJECT('item_name', 'Smoky Charred Paneer Tikka', 'variant_code', 'HALF', 'qty', 1),
    JSON_OBJECT('item_name', 'Crispy Honey Chili Potatoes', 'variant_code', 'MEDIUM', 'qty', 1),
    JSON_OBJECT('item_name', 'Spiced Ginger Mint Cooler', 'variant_code', 'MEDIUM', 'qty', 2)
  ),
  '2026-01-01 00:00:00',
  '2027-12-31 23:59:59',
  1
WHERE NOT EXISTS (SELECT 1 FROM deals_combos WHERE title = 'Table Share Feast');

INSERT INTO deals_combos (
  title,
  description,
  discount_type,
  discount_value,
  applicable_items,
  valid_from,
  valid_until,
  is_active
)
SELECT
  'Dessert & Cooler Duo',
  'Belgian Dark Chocolate Brownie (With Vanilla Scoop) + Spiced Ginger Mint Cooler.',
  'FLAT',
  50.00,
  JSON_ARRAY(
    JSON_OBJECT('item_name', 'Belgian Dark Chocolate Brownie', 'variant_code', 'WITH_ICE_CREAM', 'qty', 1),
    JSON_OBJECT('item_name', 'Spiced Ginger Mint Cooler', 'variant_code', 'MEDIUM', 'qty', 1)
  ),
  '2026-01-01 00:00:00',
  '2027-12-31 23:59:59',
  1
WHERE NOT EXISTS (SELECT 1 FROM deals_combos WHERE title = 'Dessert & Cooler Duo');
