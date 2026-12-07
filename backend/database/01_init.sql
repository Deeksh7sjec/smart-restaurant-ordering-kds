-- ============================================================================
-- Smart Restaurant Management Ecosystem - Phase 1 MySQL Migration
-- Target: MySQL 8.0+ (InnoDB, utf8mb4)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_restaurant_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_restaurant_db;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Staff & Kitchen Stations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name       VARCHAR(120) NOT NULL,
  role            ENUM('WAITER', 'MANAGER', 'CHEF', 'ADMIN') NOT NULL DEFAULT 'WAITER',
  pin_hash        VARCHAR(255) NOT NULL,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_staff_role_active (role, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kitchen_stations (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code                  VARCHAR(32) NOT NULL,
  name                  VARCHAR(80) NOT NULL,
  target_prep_seconds   INT UNSIGNED NOT NULL DEFAULT 900,
  warning_prep_seconds  INT UNSIGNED NOT NULL DEFAULT 600,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_station_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Floor Layout & Guest Table Sessions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS restaurant_tables (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  table_number    VARCHAR(24) NOT NULL,
  zone_name       VARCHAR(64) NOT NULL DEFAULT 'Main Hall',
  qr_token        CHAR(36) NOT NULL,
  capacity        TINYINT UNSIGNED NOT NULL DEFAULT 4,
  pos_x           INT NOT NULL DEFAULT 0,
  pos_y           INT NOT NULL DEFAULT 0,
  width           INT NOT NULL DEFAULT 100,
  height          INT NOT NULL DEFAULT 100,
  shape           ENUM('SQUARE', 'RECTANGLE', 'CIRCLE') NOT NULL DEFAULT 'SQUARE',
  status          ENUM('AVAILABLE', 'OCCUPIED', 'NEEDS_ASSISTANCE', 'BILL_REQUESTED') NOT NULL DEFAULT 'AVAILABLE',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_table_number (table_number),
  UNIQUE KEY uq_table_qr_token (qr_token),
  KEY idx_tables_status_zone (status, zone_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS table_sessions (
  id              CHAR(36) NOT NULL,
  table_id        INT UNSIGNED NOT NULL,
  session_pin     CHAR(4) NULL,
  guest_count     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  wifi_ssid       VARCHAR(64) NULL,
  wifi_password   VARCHAR(128) NULL,
  status          ENUM('ACTIVE', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
  started_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at       TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_sessions_table_status (table_id, status),
  KEY idx_sessions_started_at (started_at),
  CONSTRAINT fk_sessions_table
    FOREIGN KEY (table_id) REFERENCES restaurant_tables (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Menu, Allergens, Spice, Sizes & Deals
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_categories (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name            VARCHAR(80) NOT NULL,
  sort_order      INT NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  KEY idx_categories_sort (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS menu_items (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id     INT UNSIGNED NOT NULL,
  station_id      INT UNSIGNED NOT NULL,
  name            VARCHAR(140) NOT NULL,
  description     TEXT NULL,
  image_url       VARCHAR(512) NULL,
  base_price      DECIMAL(10, 2) NOT NULL,
  spice_level     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_vegetarian   BOOLEAN NOT NULL DEFAULT TRUE,
  allergens       JSON NULL,
  variants        JSON NULL,
  prep_seconds    INT UNSIGNED NULL,
  is_available    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_menu_category_avail (category_id, is_available),
  KEY idx_menu_station (station_id),
  CONSTRAINT fk_menu_category
    FOREIGN KEY (category_id) REFERENCES menu_categories (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_menu_station
    FOREIGN KEY (station_id) REFERENCES kitchen_stations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_menu_price_nonneg CHECK (base_price >= 0),
  CONSTRAINT chk_menu_spice_range CHECK (spice_level <= 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deals_combos (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title             VARCHAR(140) NOT NULL,
  description       TEXT NULL,
  discount_type     ENUM('PERCENTAGE', 'FLAT', 'COMBO_PRICE') NOT NULL,
  discount_value    DECIMAL(10, 2) NOT NULL,
  applicable_items  JSON NULL,
  valid_from        DATETIME NULL,
  valid_until       DATETIME NULL,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_deals_active_window (is_active, valid_from, valid_until),
  CONSTRAINT chk_deals_val_nonneg CHECK (discount_value >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Orders & Kitchen Display (KDS) Ticket Items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id            CHAR(36) NOT NULL,
  table_id              INT UNSIGNED NOT NULL,
  placed_by_label       VARCHAR(64) NULL,
  approved_by_staff_id  INT UNSIGNED NULL,
  status                ENUM('PENDING_APPROVAL', 'IN_KITCHEN', 'PARTIALLY_READY', 'SERVED', 'CANCELLED')
                        NOT NULL DEFAULT 'PENDING_APPROVAL',
  subtotal_amount       DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  discount_amount       DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_at           TIMESTAMP NULL,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_orders_session_status (session_id, status),
  KEY idx_orders_table_created (table_id, created_at),
  KEY idx_orders_status_created (status, created_at),
  CONSTRAINT fk_orders_session
    FOREIGN KEY (session_id) REFERENCES table_sessions (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_orders_table
    FOREIGN KEY (table_id) REFERENCES restaurant_tables (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_orders_approved_by
    FOREIGN KEY (approved_by_staff_id) REFERENCES staff_users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id          BIGINT UNSIGNED NOT NULL,
  menu_item_id      INT UNSIGNED NOT NULL,
  station_id        INT UNSIGNED NOT NULL,
  quantity          SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  selected_variant  VARCHAR(80) NULL,
  unit_price        DECIMAL(10, 2) NOT NULL,
  line_total        DECIMAL(10, 2) NOT NULL,
  custom_notes      VARCHAR(255) NULL,
  kds_status        ENUM('QUEUED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
  prep_started_at   TIMESTAMP NULL,
  ready_at          TIMESTAMP NULL,
  served_at         TIMESTAMP NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  KEY idx_kds_station_status (station_id, kds_status, created_at),
  KEY idx_order_items_menu (menu_item_id),
  CONSTRAINT fk_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_items_menu_item
    FOREIGN KEY (menu_item_id) REFERENCES menu_items (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_items_station
    FOREIGN KEY (station_id) REFERENCES kitchen_stations (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_items_qty_pos CHECK (quantity > 0),
  CONSTRAINT chk_items_price_nonneg CHECK (unit_price >= 0 AND line_total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Waiter Call Bell & Live Floor Alerts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS service_requests (
  id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id            CHAR(36) NOT NULL,
  table_id              INT UNSIGNED NOT NULL,
  request_type          ENUM('WATER', 'CUTLERY', 'ASSISTANCE', 'BILL', 'CASH_COLLECTION') NOT NULL,
  notes                 VARCHAR(255) NULL,
  status                ENUM('OPEN', 'ACKNOWLEDGED', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
  acknowledged_by_id    INT UNSIGNED NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at           TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_service_status_table (status, table_id, created_at),
  KEY idx_service_session (session_id),
  CONSTRAINT fk_service_session
    FOREIGN KEY (session_id) REFERENCES table_sessions (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_service_table
    FOREIGN KEY (table_id) REFERENCES restaurant_tables (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_service_staff
    FOREIGN KEY (acknowledged_by_id) REFERENCES staff_users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Split Billing, Payments, Email Receipts & 1-Tap Reviews
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id            CHAR(36) NOT NULL,
  split_label           VARCHAR(80) NULL,
  payer_email           VARCHAR(180) NULL,
  subtotal_amount       DECIMAL(10, 2) NOT NULL,
  tax_amount            DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  tip_amount            DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount          DECIMAL(10, 2) NOT NULL,
  payment_method        ENUM('CASH', 'CARD', 'UPI', 'GOOGLE_PAY', 'APPLE_PAY', 'BANK_TRANSFER') NOT NULL,
  gateway_reference     VARCHAR(128) NULL,
  status                ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
  receipt_sent_at       TIMESTAMP NULL,
  paid_at               TIMESTAMP NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_session_status (session_id, status),
  KEY idx_payments_gateway_ref (gateway_reference),
  CONSTRAINT fk_payments_session
    FOREIGN KEY (session_id) REFERENCES table_sessions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_payments_amounts_nonneg
    CHECK (subtotal_amount >= 0 AND tax_amount >= 0 AND tip_amount >= 0 AND total_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guest_reviews (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id      CHAR(36) NOT NULL,
  table_id        INT UNSIGNED NOT NULL,
  rating          TINYINT UNSIGNED NOT NULL,
  quick_tag       VARCHAR(64) NULL,
  comment         VARCHAR(500) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reviews_rating_created (rating, created_at),
  KEY idx_reviews_table (table_id),
  CONSTRAINT fk_reviews_session
    FOREIGN KEY (session_id) REFERENCES table_sessions (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_table
    FOREIGN KEY (table_id) REFERENCES restaurant_tables (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 7. Seed Reference Data (Stations, Categories & Sample Tables)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO kitchen_stations (id, code, name, target_prep_seconds, warning_prep_seconds) VALUES
  (1, 'GRILL',   'Grill & Tandoor', 900,  600),
  (2, 'FRYER',   'Fryer & Wok',     600,  420),
  (3, 'BAR',     'Beverages & Bar', 240,  150),
  (4, 'DESSERT', 'Desserts & Cold', 360,  240);

INSERT IGNORE INTO menu_categories (id, name, sort_order) VALUES
  (1, 'Starters & Small Plates', 1),
  (2, 'Mains',                   2),
  (3, 'Drinks & Mocktails',      3),
  (4, 'Desserts',                4);

INSERT IGNORE INTO restaurant_tables (id, table_number, zone_name, qr_token, capacity, pos_x, pos_y, shape) VALUES
  (1, 'T-01', 'Main Hall', UUID(), 4, 120, 140, 'SQUARE'),
  (2, 'T-02', 'Main Hall', UUID(), 4, 280, 140, 'SQUARE'),
  (3, 'T-03', 'Patio',     UUID(), 6, 460, 140, 'RECTANGLE'),
  (4, 'T-04', 'Lounge',    UUID(), 2, 120, 310, 'CIRCLE');