-- ============================================================================
-- KMS BPSDMD SULUT — Database Migration (untuk DB yang SUDAH terinstall)
-- ----------------------------------------------------------------------------
-- File ini AMAN dijalankan beberapa kali (idempotent: pakai IF NOT EXISTS).
-- Untuk install fresh, cukup pakai schema.sql.
-- ----------------------------------------------------------------------------
-- Cara import:  mysql -u <user> -p <database> < migrations.sql
--           atau via phpMyAdmin → tab Import
-- ============================================================================

SET NAMES utf8mb4;

-- ── password_resets ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS password_resets (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME DEFAULT NULL,
  ip          VARCHAR(45) DEFAULT NULL,
  user_agent  VARCHAR(255) DEFAULT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_pr_user (user_id),
  UNIQUE KEY uq_pr_token (token_hash),
  CONSTRAINT fk_pr_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── activity_logs ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS activity_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  action      VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) DEFAULT NULL,
  entity_id   INT UNSIGNED DEFAULT NULL,
  ip          VARCHAR(45) DEFAULT NULL,
  user_agent  VARCHAR(500) DEFAULT NULL,
  device      VARCHAR(120) DEFAULT NULL,
  detail      TEXT DEFAULT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_act_user (user_id, created_at),
  KEY ix_act_action (action),
  CONSTRAINT fk_act_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── knowledge_comments + likes ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_comments (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  knowledge_id INT UNSIGNED NOT NULL,
  author_id    INT UNSIGNED NOT NULL,
  parent_id    INT UNSIGNED DEFAULT NULL,
  content      TEXT NOT NULL,
  likes        INT NOT NULL DEFAULT 0,
  is_deleted   TINYINT(1) NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_kc_knowledge (knowledge_id),
  KEY ix_kc_parent (parent_id),
  KEY ix_kc_author (author_id),
  CONSTRAINT fk_kc_k       FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id)   ON DELETE CASCADE,
  CONSTRAINT fk_kc_author2 FOREIGN KEY (author_id)    REFERENCES users(id)             ON DELETE CASCADE,
  CONSTRAINT fk_kc_parent  FOREIGN KEY (parent_id)    REFERENCES knowledge_comments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_comment_likes (
  user_id    INT UNSIGNED NOT NULL,
  comment_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, comment_id),
  KEY ix_kcl_cid (comment_id),
  CONSTRAINT fk_kcl_u FOREIGN KEY (user_id)    REFERENCES users(id)               ON DELETE CASCADE,
  CONSTRAINT fk_kcl_c FOREIGN KEY (comment_id) REFERENCES knowledge_comments(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── knowledge_revisions ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_revisions (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  knowledge_id  INT UNSIGNED NOT NULL,
  editor_id     INT UNSIGNED NOT NULL,
  action        ENUM('create','update','publish','reject','delete','file_replace') NOT NULL,
  diff          TEXT DEFAULT NULL,
  note          VARCHAR(500) DEFAULT NULL,
  ip            VARCHAR(45) DEFAULT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_kr2_knowledge (knowledge_id, created_at),
  KEY ix_kr2_editor (editor_id),
  CONSTRAINT fk_kr2_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_kr2_u FOREIGN KEY (editor_id)    REFERENCES users(id)           ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── knowledge_views_log ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_views_log (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  knowledge_id INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED DEFAULT NULL,
  ip           VARCHAR(45) DEFAULT NULL,
  user_agent   VARCHAR(500) DEFAULT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_kvl_kid (knowledge_id, created_at),
  KEY ix_kvl_uid (user_id),
  CONSTRAINT fk_kvl_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── user_settings ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id              INT UNSIGNED PRIMARY KEY,
  notif_email          TINYINT(1) NOT NULL DEFAULT 1,
  notif_push           TINYINT(1) NOT NULL DEFAULT 1,
  notif_approval       TINYINT(1) NOT NULL DEFAULT 1,
  notif_comment        TINYINT(1) NOT NULL DEFAULT 1,
  notif_mention        TINYINT(1) NOT NULL DEFAULT 1,
  notif_forum_reply    TINYINT(1) NOT NULL DEFAULT 1,
  notif_knowledge_new  TINYINT(1) NOT NULL DEFAULT 0,
  ai_enable            TINYINT(1) NOT NULL DEFAULT 1,
  ai_personalize       TINYINT(1) NOT NULL DEFAULT 1,
  ai_save_history      TINYINT(1) NOT NULL DEFAULT 1,
  ai_recommendation    ENUM('off','daily','weekly') NOT NULL DEFAULT 'weekly',
  ai_language          ENUM('id','en') NOT NULL DEFAULT 'id',
  two_factor_enabled   TINYINT(1) NOT NULL DEFAULT 0,
  login_alert          TINYINT(1) NOT NULL DEFAULT 1,
  session_timeout_min  INT NOT NULL DEFAULT 60,
  show_email           TINYINT(1) NOT NULL DEFAULT 0,
  show_phone           TINYINT(1) NOT NULL DEFAULT 0,
  extra                TEXT DEFAULT NULL,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_us_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── knowledge_items: tambah kolom yang dibutuhkan revisi flow ───────────────
-- Catatan: ALTER ... ADD COLUMN IF NOT EXISTS hanya didukung MariaDB 10.0+ /
-- MySQL 8.0.29+. Untuk versi lebih lama, gunakan procedure di bawah.
DROP PROCEDURE IF EXISTS kms_add_col;
DELIMITER $$
CREATE PROCEDURE kms_add_col(IN tbl VARCHAR(64), IN col VARCHAR(64), IN ddl TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tbl AND COLUMN_NAME = col
  ) THEN
    SET @s = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN ', ddl);
    PREPARE stmt FROM @s;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL kms_add_col('knowledge_items', 'last_editor_id', '`last_editor_id` INT UNSIGNED DEFAULT NULL AFTER `reviewer_id`');
CALL kms_add_col('knowledge_items', 'last_edit_note', '`last_edit_note` VARCHAR(500) DEFAULT NULL AFTER `last_editor_id`');

DROP PROCEDURE IF EXISTS kms_add_col;
