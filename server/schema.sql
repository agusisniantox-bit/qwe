-- ============================================================================
-- KMS BPSDMD SULUT — Database Schema (MySQL/MariaDB)
-- ----------------------------------------------------------------------------
-- Import via phpMyAdmin (Import tab) or:
--   mysql -u <user> -p <database> < schema.sql
-- Designed for MySQL 5.7+ / MariaDB 10.3+
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- users
-- ============================================================================
DROP TABLE IF EXISTS users;
CREATE TABLE users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(150)  NOT NULL,
  email           VARCHAR(190)  NOT NULL UNIQUE,
  password_hash   VARCHAR(255)  NOT NULL,
  role            ENUM('super_admin','admin','widyaiswara','pegawai','reviewer','pimpinan','guest') NOT NULL DEFAULT 'pegawai',
  department      VARCHAR(150)  DEFAULT NULL,
  position        VARCHAR(150)  DEFAULT NULL,
  nip             VARCHAR(64)   DEFAULT NULL,
  phone           VARCHAR(40)   DEFAULT NULL,
  avatar_path     VARCHAR(255)  DEFAULT NULL,
  points          INT           NOT NULL DEFAULT 0,
  badges          TEXT          DEFAULT NULL,                                  -- JSON array
  status          ENUM('pending','active','inactive','rejected') NOT NULL DEFAULT 'pending',
  status_reason   VARCHAR(255)  DEFAULT NULL,                                  -- reason if rejected
  approved_by     INT UNSIGNED  DEFAULT NULL,
  approved_at     DATETIME      DEFAULT NULL,
  last_login_at   DATETIME      DEFAULT NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_users_status (status),
  KEY ix_users_role   (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- knowledge_items
-- ============================================================================
DROP TABLE IF EXISTS knowledge_items;
CREATE TABLE knowledge_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(255)  NOT NULL,
  description     TEXT          DEFAULT NULL,
  category        VARCHAR(100)  DEFAULT NULL,
  type            ENUM('modul','sop','video','best_practice','inovasi','artikel','faq','template','presentasi') NOT NULL DEFAULT 'modul',
  tags            TEXT          DEFAULT NULL,                                  -- JSON array
  author_id       INT UNSIGNED  NOT NULL,
  status          ENUM('draft','review','approved','published','rejected') NOT NULL DEFAULT 'review',
  reviewer_id     INT UNSIGNED  DEFAULT NULL,
  review_note     TEXT          DEFAULT NULL,
  last_editor_id  INT UNSIGNED  DEFAULT NULL,
  last_edit_note  VARCHAR(500)  DEFAULT NULL,
  -- file storage
  source          ENUM('upload','url') NOT NULL DEFAULT 'upload',
  file_path       VARCHAR(255)  DEFAULT NULL,                                  -- relative to /uploads/knowledge/
  file_original   VARCHAR(255)  DEFAULT NULL,
  file_mime       VARCHAR(100)  DEFAULT NULL,
  file_size       BIGINT        DEFAULT 0,
  file_url        VARCHAR(500)  DEFAULT NULL,                                  -- for video URL (YouTube/Vimeo/MP4)
  thumbnail_path  VARCHAR(255)  DEFAULT NULL,
  extracted_text  MEDIUMTEXT    DEFAULT NULL,                                  -- for AI search
  version         VARCHAR(20)   NOT NULL DEFAULT '1.0',
  views           INT           NOT NULL DEFAULT 0,
  downloads       INT           NOT NULL DEFAULT 0,
  likes           INT           NOT NULL DEFAULT 0,
  rating_sum      INT           NOT NULL DEFAULT 0,
  rating_count    INT           NOT NULL DEFAULT 0,
  comments_count  INT           NOT NULL DEFAULT 0,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_ki_author (author_id),
  KEY ix_ki_type   (type),
  KEY ix_ki_status (status),
  FULLTEXT KEY ft_ki_search (title, description, extracted_text),
  CONSTRAINT fk_ki_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- knowledge_likes / bookmarks / favorites
-- ============================================================================
DROP TABLE IF EXISTS knowledge_likes;
CREATE TABLE knowledge_likes (
  user_id     INT UNSIGNED NOT NULL,
  knowledge_id INT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, knowledge_id),
  KEY ix_kl_kid (knowledge_id),
  CONSTRAINT fk_kl_u FOREIGN KEY (user_id)      REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_kl_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

DROP TABLE IF EXISTS knowledge_bookmarks;
CREATE TABLE knowledge_bookmarks (
  user_id     INT UNSIGNED NOT NULL,
  knowledge_id INT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, knowledge_id),
  KEY ix_kb_kid (knowledge_id),
  CONSTRAINT fk_kb_u FOREIGN KEY (user_id)      REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_kb_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

DROP TABLE IF EXISTS knowledge_favorites;
CREATE TABLE knowledge_favorites (
  user_id     INT UNSIGNED NOT NULL,
  knowledge_id INT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, knowledge_id),
  KEY ix_kf_kid (knowledge_id),
  CONSTRAINT fk_kf_u FOREIGN KEY (user_id)      REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_kf_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

DROP TABLE IF EXISTS knowledge_ratings;
CREATE TABLE knowledge_ratings (
  user_id     INT UNSIGNED NOT NULL,
  knowledge_id INT UNSIGNED NOT NULL,
  rating      TINYINT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, knowledge_id),
  KEY ix_kr_kid (knowledge_id),
  CONSTRAINT fk_kr_u FOREIGN KEY (user_id)      REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_kr_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

DROP TABLE IF EXISTS knowledge_downloads;
CREATE TABLE knowledge_downloads (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  knowledge_id INT UNSIGNED NOT NULL,
  ip           VARCHAR(45) DEFAULT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_kd_user (user_id),
  KEY ix_kd_kid  (knowledge_id),
  CONSTRAINT fk_kd_u FOREIGN KEY (user_id)      REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_kd_k FOREIGN KEY (knowledge_id) REFERENCES knowledge_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- forum_posts
-- ============================================================================
DROP TABLE IF EXISTS forum_posts;
CREATE TABLE forum_posts (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(255) NOT NULL,
  content      MEDIUMTEXT NOT NULL,
  category     VARCHAR(100) DEFAULT NULL,
  tags         TEXT DEFAULT NULL,                                              -- JSON array
  author_id    INT UNSIGNED NOT NULL,
  is_pinned    TINYINT(1) NOT NULL DEFAULT 0,
  is_locked    TINYINT(1) NOT NULL DEFAULT 0,
  views        INT NOT NULL DEFAULT 0,
  likes        INT NOT NULL DEFAULT 0,
  comments_count INT NOT NULL DEFAULT 0,
  last_activity DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_fp_author (author_id),
  KEY ix_fp_category (category),
  KEY ix_fp_activity (last_activity),
  FULLTEXT KEY ft_fp_search (title, content),
  CONSTRAINT fk_fp_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS forum_post_likes;
CREATE TABLE forum_post_likes (
  user_id INT UNSIGNED NOT NULL,
  post_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  KEY ix_fpl_pid (post_id),
  CONSTRAINT fk_fpl_u FOREIGN KEY (user_id) REFERENCES users(id)       ON DELETE CASCADE,
  CONSTRAINT fk_fpl_p FOREIGN KEY (post_id) REFERENCES forum_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- forum_comments — supports nested reply via parent_id
-- ============================================================================
DROP TABLE IF EXISTS forum_comments;
CREATE TABLE forum_comments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id     INT UNSIGNED NOT NULL,
  author_id   INT UNSIGNED NOT NULL,
  parent_id   INT UNSIGNED DEFAULT NULL,                                       -- null = top-level, else points to forum_comments.id
  content     TEXT NOT NULL,
  likes       INT NOT NULL DEFAULT 0,
  is_deleted  TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_fc_post   (post_id),
  KEY ix_fc_parent (parent_id),
  KEY ix_fc_author (author_id),
  KEY ix_fc_created(created_at),
  CONSTRAINT fk_fc_p FOREIGN KEY (post_id)   REFERENCES forum_posts(id)    ON DELETE CASCADE,
  CONSTRAINT fk_fc_u FOREIGN KEY (author_id) REFERENCES users(id)          ON DELETE CASCADE,
  CONSTRAINT fk_fc_parent FOREIGN KEY (parent_id) REFERENCES forum_comments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS forum_comment_likes;
CREATE TABLE forum_comment_likes (
  user_id    INT UNSIGNED NOT NULL,
  comment_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, comment_id),
  KEY ix_fcl_cid (comment_id),
  CONSTRAINT fk_fcl_u FOREIGN KEY (user_id)    REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_fcl_c FOREIGN KEY (comment_id) REFERENCES forum_comments(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- notifications
-- ============================================================================
DROP TABLE IF EXISTS notifications;
CREATE TABLE notifications (
  id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id   INT UNSIGNED NOT NULL,
  type      ENUM('approval','comment','mention','training','system','achievement','registration') NOT NULL,
  title     VARCHAR(190) NOT NULL,
  message   TEXT NOT NULL,
  link      VARCHAR(255) DEFAULT NULL,
  read_flag TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_n_user (user_id, read_flag, created_at),
  CONSTRAINT fk_n_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- points_log — audit trail untuk sistem poin
-- ============================================================================
DROP TABLE IF EXISTS points_log;
CREATE TABLE points_log (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  points     INT NOT NULL,                                                    -- positive or negative
  reason     VARCHAR(80) NOT NULL,                                             -- e.g. 'register_approved','upload','knowledge_published','download_received','forum_post','forum_comment','comment_like'
  ref_type   VARCHAR(40) DEFAULT NULL,
  ref_id     INT UNSIGNED DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_pl_user (user_id, created_at),
  CONSTRAINT fk_pl_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- ai_chat_log — riwayat chat AI Assistant
-- ============================================================================
DROP TABLE IF EXISTS ai_chat_log;
CREATE TABLE ai_chat_log (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  message     TEXT NOT NULL,
  response    MEDIUMTEXT NOT NULL,
  context_ids TEXT DEFAULT NULL,                                               -- JSON array dari knowledge id yang dipakai sebagai konteks
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_acl_user (user_id, created_at),
  CONSTRAINT fk_acl_u FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- audit_log — admin actions
-- ============================================================================
DROP TABLE IF EXISTS audit_log;
CREATE TABLE audit_log (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id   INT UNSIGNED DEFAULT NULL,
  action     VARCHAR(80) NOT NULL,                                             -- e.g. 'user.approve','user.reject','knowledge.publish'
  entity_type VARCHAR(40) DEFAULT NULL,
  entity_id  INT UNSIGNED DEFAULT NULL,
  ip         VARCHAR(45) DEFAULT NULL,
  detail     TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_al_actor (actor_id, created_at),
  KEY ix_al_entity (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- rate_limit
-- ============================================================================
DROP TABLE IF EXISTS rate_limit;
CREATE TABLE rate_limit (
  rl_key     VARCHAR(150) NOT NULL,
  attempts   INT NOT NULL DEFAULT 0,
  first_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (rl_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- categories — kategori bebas dikelola admin
-- ============================================================================
DROP TABLE IF EXISTS categories;
CREATE TABLE categories (
  id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(100) NOT NULL,
  scope ENUM('knowledge','forum') NOT NULL DEFAULT 'knowledge',
  color VARCHAR(20) DEFAULT NULL,
  UNIQUE KEY uq_categories_name_scope (name, scope)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO categories (name, scope, color) VALUES
  ('Manajemen Pelatihan',   'knowledge', '#4f46e5'),
  ('Administrasi',          'knowledge', '#06b6d4'),
  ('Inovasi Daerah',        'knowledge', '#10b981'),
  ('Pelaporan Kinerja',     'knowledge', '#8b5cf6'),
  ('Desain Pembelajaran',   'knowledge', '#f59e0b'),
  ('Evaluasi Pembelajaran', 'knowledge', '#ef4444'),
  ('Kepegawaian',           'knowledge', '#0ea5e9'),
  ('Teknologi',             'knowledge', '#a855f7'),
  ('Inovasi Pembelajaran',  'forum',     '#4f46e5'),
  ('Evaluasi',              'forum',     '#06b6d4'),
  ('Kepegawaian',           'forum',     '#10b981'),
  ('Teknologi',             'forum',     '#8b5cf6'),
  ('Kebijakan',             'forum',     '#f59e0b');

-- ============================================================================
-- password_resets — token lupa password (one-time, time-limited)
-- ============================================================================
DROP TABLE IF EXISTS password_resets;
CREATE TABLE password_resets (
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

-- ============================================================================
-- activity_logs — log aktivitas per user (login, logout, view, download, dll.)
--                 berisi IP address, user-agent (perangkat), action, dll.
-- ============================================================================
DROP TABLE IF EXISTS activity_logs;
CREATE TABLE activity_logs (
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

-- ============================================================================
-- knowledge_comments — komentar & diskusi pada knowledge items (mendukung reply)
-- ============================================================================
DROP TABLE IF EXISTS knowledge_comments;
CREATE TABLE knowledge_comments (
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

DROP TABLE IF EXISTS knowledge_comment_likes;
CREATE TABLE knowledge_comment_likes (
  user_id    INT UNSIGNED NOT NULL,
  comment_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, comment_id),
  KEY ix_kcl_cid (comment_id),
  CONSTRAINT fk_kcl_u FOREIGN KEY (user_id)    REFERENCES users(id)               ON DELETE CASCADE,
  CONSTRAINT fk_kcl_c FOREIGN KEY (comment_id) REFERENCES knowledge_comments(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- knowledge_revisions — log perubahan/revisi knowledge (siapa, kapan, apa)
-- ============================================================================
DROP TABLE IF EXISTS knowledge_revisions;
CREATE TABLE knowledge_revisions (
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

-- ============================================================================
-- knowledge_views_log — siapa membuka knowledge mana (untuk analytics & log)
-- ============================================================================
DROP TABLE IF EXISTS knowledge_views_log;
CREATE TABLE knowledge_views_log (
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

-- ============================================================================
-- user_settings — pengaturan per user (Profil, Notifikasi, AI, Keamanan)
-- ============================================================================
DROP TABLE IF EXISTS user_settings;
CREATE TABLE user_settings (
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

SET FOREIGN_KEY_CHECKS = 1;
