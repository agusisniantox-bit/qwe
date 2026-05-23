<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/activity.php';

/**
 * Allowed setting keys with their type. Sent both ways through the API.
 *   - bool: stored as TINYINT(1)
 *   - int : INT
 *   - enum: ENUM (validated against allowed values)
 */
function settings_schema(): array {
    return [
        // notifications
        'notif_email'         => ['type' => 'bool'],
        'notif_push'          => ['type' => 'bool'],
        'notif_approval'      => ['type' => 'bool'],
        'notif_comment'       => ['type' => 'bool'],
        'notif_mention'       => ['type' => 'bool'],
        'notif_forum_reply'   => ['type' => 'bool'],
        'notif_knowledge_new' => ['type' => 'bool'],
        // ai
        'ai_enable'           => ['type' => 'bool'],
        'ai_personalize'      => ['type' => 'bool'],
        'ai_save_history'     => ['type' => 'bool'],
        'ai_recommendation'   => ['type' => 'enum', 'allowed' => ['off','daily','weekly']],
        'ai_language'         => ['type' => 'enum', 'allowed' => ['id','en']],
        // security
        'two_factor_enabled'  => ['type' => 'bool'],
        'login_alert'         => ['type' => 'bool'],
        'session_timeout_min' => ['type' => 'int', 'min' => 5, 'max' => 1440],
        // profile
        'show_email'          => ['type' => 'bool'],
        'show_phone'          => ['type' => 'bool'],
    ];
}

function ensure_settings_row(int $userId): void {
    db_exec('INSERT IGNORE INTO user_settings (user_id) VALUES (?)', [$userId]);
}

function format_settings(array $row): array {
    $out = [];
    foreach (settings_schema() as $k => $meta) {
        $v = $row[$k] ?? null;
        if ($meta['type'] === 'bool') $out[$k] = (bool)(int)$v;
        elseif ($meta['type'] === 'int') $out[$k] = (int)$v;
        else $out[$k] = (string)$v;
    }
    return $out;
}

/**
 * GET /api/settings
 *   Returns the current user's settings. Auto-creates row on first call.
 */
function get_settings(): void {
    $u = require_auth();
    ensure_settings_row((int)$u['id']);
    $row = db_one('SELECT * FROM user_settings WHERE user_id = ?', [(int)$u['id']]);
    json_ok(['settings' => format_settings($row ?? [])]);
}

/**
 * PATCH /api/settings
 *   Body: any subset of allowed keys. Validates types/ranges.
 */
function update_settings(): void {
    $u = require_auth();
    ensure_settings_row((int)$u['id']);

    $in = read_input();
    $schema = settings_schema();
    $fields = [];
    $params = [];

    foreach ($in as $k => $v) {
        if (!isset($schema[$k])) continue;
        $meta = $schema[$k];
        if ($meta['type'] === 'bool') {
            $val = $v ? 1 : 0;
        } elseif ($meta['type'] === 'int') {
            $val = (int)$v;
            if (isset($meta['min']) && $val < $meta['min']) $val = $meta['min'];
            if (isset($meta['max']) && $val > $meta['max']) $val = $meta['max'];
        } elseif ($meta['type'] === 'enum') {
            if (!in_array((string)$v, $meta['allowed'], true)) {
                json_error("Nilai tidak valid untuk $k", 400);
            }
            $val = (string)$v;
        } else {
            continue;
        }
        $fields[] = "$k = ?";
        $params[] = $val;
    }

    if (!$fields) json_error('Tidak ada perubahan', 400);

    $params[] = (int)$u['id'];
    db_exec('UPDATE user_settings SET ' . implode(', ', $fields) . ' WHERE user_id = ?', $params);

    log_activity('settings.update', 'settings', (int)$u['id'], implode(',', array_keys($in)));

    $row = db_one('SELECT * FROM user_settings WHERE user_id = ?', [(int)$u['id']]);
    json_ok(['settings' => format_settings($row ?? [])]);
}
