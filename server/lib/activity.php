<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/response.php';

/**
 * Activity logging library — write a row to activity_logs.
 *
 * Usage:
 *   log_activity('knowledge.download', 'knowledge', 123, 'optional detail');
 *   log_activity('login', 'user', $userId);
 *
 * If $userId is null, uses the current authenticated user (auth_user()).
 * Skips silently if no user (no activity log written for full guests on login_failed
 * unless explicit user_id passed).
 */
function log_activity(string $action, ?string $entityType = null, ?int $entityId = null, ?string $detail = null, ?int $userId = null): void {
    try {
        if ($userId === null) {
            if (function_exists('auth_user')) {
                $u = auth_user();
                if ($u && !empty($u['id'])) $userId = (int)$u['id'];
            }
        }
        if ($userId === null) return;
        $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
        if (strlen($ua) > 500) $ua = substr($ua, 0, 500);
        $device = parse_device($ua);
        db_exec(
            'INSERT INTO activity_logs (user_id, action, entity_type, entity_id, ip, user_agent, device, detail)
             VALUES (?,?,?,?,?,?,?,?)',
            [$userId, $action, $entityType, $entityId, client_ip(), $ua ?: null, $device, $detail]
        );
    } catch (Throwable $e) {
        // Activity logging must never break a request
        error_log('[KMS activity] ' . $e->getMessage());
    }
}

/**
 * Parse User-Agent string into a friendly device label.
 * Returns short string e.g. "Chrome on Windows", "Safari on iPhone".
 */
function parse_device(string $ua): string {
    if ($ua === '') return 'Unknown';
    $os = 'Unknown OS';
    if (preg_match('/Windows NT 10/i', $ua))      $os = 'Windows 10/11';
    elseif (preg_match('/Windows NT 6\.[123]/i', $ua)) $os = 'Windows 7/8';
    elseif (preg_match('/Mac OS X|Macintosh/i', $ua))  $os = 'macOS';
    elseif (preg_match('/iPhone/i', $ua))               $os = 'iPhone';
    elseif (preg_match('/iPad/i', $ua))                 $os = 'iPad';
    elseif (preg_match('/Android/i', $ua))              $os = 'Android';
    elseif (preg_match('/Linux/i', $ua))                $os = 'Linux';

    $browser = 'Unknown Browser';
    if     (preg_match('/Edg\//i', $ua))                                            $browser = 'Edge';
    elseif (preg_match('/OPR\/|Opera/i', $ua))                                      $browser = 'Opera';
    elseif (preg_match('/Chrome\//i', $ua) && !preg_match('/Edg\//i', $ua))          $browser = 'Chrome';
    elseif (preg_match('/Firefox\//i', $ua))                                        $browser = 'Firefox';
    elseif (preg_match('/Safari\//i', $ua) && !preg_match('/Chrome|CriOS/i', $ua))   $browser = 'Safari';
    elseif (preg_match('/CriOS/i', $ua))                                            $browser = 'Chrome iOS';

    return "$browser on $os";
}

/**
 * Return paginated activity log rows for a specific user.
 */
function fetch_activity_logs(int $userId, int $limit = 50, int $offset = 0, ?string $actionFilter = null): array {
    $where = ['user_id = ?'];
    $params = [$userId];
    if ($actionFilter !== null && $actionFilter !== '') {
        $where[] = 'action = ?';
        $params[] = $actionFilter;
    }
    $rows = db_all(
        'SELECT id, action, entity_type, entity_id, ip, user_agent, device, detail, created_at
         FROM activity_logs
         WHERE ' . implode(' AND ', $where) . '
         ORDER BY id DESC LIMIT ' . max(1, min(200, $limit)) . ' OFFSET ' . max(0, $offset),
        $params
    );
    $total = (int)(db_one('SELECT COUNT(*) AS c FROM activity_logs WHERE ' . implode(' AND ', $where), $params)['c'] ?? 0);
    return ['logs' => $rows, 'total' => $total];
}
