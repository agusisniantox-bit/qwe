<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/activity.php';

/**
 * GET /api/activity?limit=&offset=&action=
 *   Returns the current user's own activity log.
 */
function my_activity(): void {
    $u = require_auth();
    $limit = (int)($_GET['limit'] ?? 50);
    $offset = (int)($_GET['offset'] ?? 0);
    $action = trim((string)($_GET['action'] ?? ''));
    $r = fetch_activity_logs((int)$u['id'], $limit, $offset, $action ?: null);
    json_ok($r);
}

/**
 * GET /api/users/{id}/activity?limit=&offset=&action=
 *   Admin-only — view another user's activity log. Self-access also allowed.
 */
function user_activity(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    if ($id !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    $limit = (int)($_GET['limit'] ?? 50);
    $offset = (int)($_GET['offset'] ?? 0);
    $action = trim((string)($_GET['action'] ?? ''));
    $r = fetch_activity_logs($id, $limit, $offset, $action ?: null);
    json_ok($r);
}
