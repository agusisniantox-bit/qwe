<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';

function list_notifications(): void {
    $u = require_auth();
    $limit = min(100, max(1, (int)($_GET['limit'] ?? 30)));
    $rows = db_all('SELECT id, type, title, message, link, read_flag, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ' . $limit, [(int)$u['id']]);
    $unread = (int)(db_one('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_flag = 0', [(int)$u['id']])['c'] ?? 0);
    json_ok([
        'notifications' => array_map(function($n) {
            return [
                'id'        => (int)$n['id'],
                'type'      => $n['type'],
                'title'     => $n['title'],
                'message'   => $n['message'],
                'link'      => $n['link'],
                'read'      => (bool)$n['read_flag'],
                'createdAt' => $n['created_at'],
            ];
        }, $rows),
        'unread' => $unread,
    ]);
}

function mark_read(string $id): void {
    $u = require_auth();
    db_exec('UPDATE notifications SET read_flag = 1 WHERE id = ? AND user_id = ?', [(int)$id, (int)$u['id']]);
    json_ok(['ok' => true]);
}

function mark_all_read(): void {
    $u = require_auth();
    db_exec('UPDATE notifications SET read_flag = 1 WHERE user_id = ?', [(int)$u['id']]);
    json_ok(['ok' => true]);
}
