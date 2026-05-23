<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/points.php';
require_once __DIR__ . '/auth.php';

function list_posts(): void {
    require_auth();
    $q       = trim((string)($_GET['q'] ?? ''));
    $category= (string)($_GET['category'] ?? '');
    $limit   = min(100, max(1, (int)($_GET['limit'] ?? 50)));
    $offset  = max(0, (int)($_GET['offset'] ?? 0));

    $where = ['1=1'];
    $params= [];
    if ($q) {
        $like = '%' . str_replace(['%','_'], ['\%','\_'], $q) . '%';
        $where[] = '(p.title LIKE ? OR p.content LIKE ?)';
        array_push($params, $like, $like);
    }
    if ($category) { $where[] = 'p.category = ?'; $params[] = $category; }

    $rows = db_all(
        "SELECT p.*, u.name AS author_name, u.role AS author_role
         FROM forum_posts p LEFT JOIN users u ON u.id = p.author_id
         WHERE " . implode(' AND ', $where) . "
         ORDER BY p.is_pinned DESC, p.last_activity DESC, p.id DESC
         LIMIT $limit OFFSET $offset",
        $params
    );
    $userId = (int)auth_user()['id'];
    $likes = $rows ? db_all(
        'SELECT post_id FROM forum_post_likes WHERE user_id = ? AND post_id IN (' . implode(',', array_fill(0, count($rows), '?')) . ')',
        array_merge([$userId], array_map(fn($r)=>(int)$r['id'], $rows))
    ) : [];
    $likeSet = array_flip(array_map(fn($r)=>(int)$r['post_id'], $likes));

    json_ok([
        'posts' => array_map(fn($r) => format_post($r, isset($likeSet[(int)$r['id']])), $rows),
        'total' => (int)(db_one("SELECT COUNT(*) AS c FROM forum_posts p WHERE " . implode(' AND ', $where), $params)['c'] ?? 0),
    ]);
}

function format_post(array $r, bool $liked = false): array {
    $tags = json_decode((string)($r['tags'] ?? ''), true) ?: [];
    return [
        'id'           => (int)$r['id'],
        'title'        => $r['title'],
        'content'      => $r['content'],
        'category'     => $r['category'],
        'tags'         => $tags,
        'author'       => $r['author_name'] ?? 'Unknown',
        'authorId'     => (int)$r['author_id'],
        'authorRole'   => $r['author_role'] ?? null,
        'isPinned'     => (bool)$r['is_pinned'],
        'isLocked'     => (bool)$r['is_locked'],
        'views'        => (int)$r['views'],
        'likes'        => (int)$r['likes'],
        'isLiked'      => $liked,
        'commentsCount'=> (int)$r['comments_count'],
        'lastActivity' => $r['last_activity'],
        'createdAt'    => $r['created_at'],
    ];
}

function get_post(string $id): void {
    require_auth();
    $id = (int)$id;
    $row = db_one(
        'SELECT p.*, u.name AS author_name, u.role AS author_role FROM forum_posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.id = ?',
        [$id]
    );
    if (!$row) json_error('Post tidak ditemukan', 404);
    db_exec('UPDATE forum_posts SET views = views + 1 WHERE id = ?', [$id]);
    $userId = (int)auth_user()['id'];
    $liked  = (bool)db_one('SELECT 1 FROM forum_post_likes WHERE user_id = ? AND post_id = ?', [$userId, $id]);
    json_ok(['post' => format_post($row, $liked)]);
}

function create_post(): void {
    $u = require_auth();
    $in = read_input();
    $title    = trim((string)($in['title'] ?? ''));
    $content  = sanitize_html((string)($in['content'] ?? ''));
    $category = trim((string)($in['category'] ?? ''));
    $tags_raw = $in['tags'] ?? [];

    if (mb_strlen($title) < 5) json_error('Judul minimal 5 karakter');
    if (mb_strlen($content) < 10) json_error('Konten minimal 10 karakter');
    if (mb_strlen($title) > 200) json_error('Judul terlalu panjang');
    if (mb_strlen($content) > 8000) json_error('Konten terlalu panjang (max 8000 karakter)');

    $tags = is_array($tags_raw) ? $tags_raw : array_filter(array_map('trim', explode(',', (string)$tags_raw)));
    $tags = array_values(array_filter(array_map('strval', $tags)));

    db_exec(
        'INSERT INTO forum_posts (title, content, category, tags, author_id, last_activity) VALUES (?,?,?,?,?, NOW())',
        [$title, $content, $category ?: null, json_encode($tags, JSON_UNESCAPED_UNICODE), (int)$u['id']]
    );
    $id = db_last_id();
    award_points((int)$u['id'], points_for('forum_post'), 'forum_post', 'forum_post', $id);
    audit_log('forum.post_create', $id, 'forum_post');

    $row = db_one('SELECT p.*, u.name AS author_name, u.role AS author_role FROM forum_posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.id = ?', [$id]);
    json_ok(['post' => format_post($row, false)]);
}

function update_post(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM forum_posts WHERE id = ?', [$id]);
    if (!$row) json_error('Post tidak ditemukan', 404);
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    $in = read_input();
    $fields = []; $params = [];
    if (isset($in['title']))    { $fields[] = 'title = ?';    $params[] = trim((string)$in['title']); }
    if (isset($in['content']))  { $fields[] = 'content = ?';  $params[] = sanitize_html((string)$in['content']); }
    if (isset($in['category'])) { $fields[] = 'category = ?'; $params[] = trim((string)$in['category']); }
    if (isset($in['tags'])) {
        $tags = is_array($in['tags']) ? $in['tags'] : array_filter(array_map('trim', explode(',', (string)$in['tags'])));
        $fields[] = 'tags = ?'; $params[] = json_encode(array_values($tags), JSON_UNESCAPED_UNICODE);
    }
    if (isset($in['isPinned']) && role_at_least($u['role'], 'admin')) { $fields[] = 'is_pinned = ?'; $params[] = $in['isPinned'] ? 1 : 0; }
    if (!$fields) json_error('Tidak ada perubahan');
    $params[] = $id;
    db_exec('UPDATE forum_posts SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);
    audit_log('forum.post_update', $id, 'forum_post');
    json_ok(['ok' => true]);
}

function delete_post(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM forum_posts WHERE id = ?', [$id]);
    if (!$row) json_error('Post tidak ditemukan', 404);
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    db_exec('DELETE FROM forum_posts WHERE id = ?', [$id]);
    audit_log('forum.post_delete', $id, 'forum_post');
    json_ok(['ok' => true]);
}

function toggle_post_like(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $exists = db_one('SELECT 1 FROM forum_post_likes WHERE user_id = ? AND post_id = ?', [(int)$u['id'], $id]);
    if ($exists) {
        db_exec('DELETE FROM forum_post_likes WHERE user_id = ? AND post_id = ?', [(int)$u['id'], $id]);
        db_exec('UPDATE forum_posts SET likes = GREATEST(0, likes - 1) WHERE id = ?', [$id]);
        json_ok(['liked' => false]);
    } else {
        db_exec('INSERT INTO forum_post_likes (user_id, post_id) VALUES (?, ?)', [(int)$u['id'], $id]);
        db_exec('UPDATE forum_posts SET likes = likes + 1 WHERE id = ?', [$id]);
        json_ok(['liked' => true]);
    }
}

function list_comments(string $postId): void {
    $u = require_auth();
    $postId = (int)$postId;
    $since = (int)($_GET['since'] ?? 0);   // realtime polling cursor

    $whereSince = $since > 0 ? ' AND c.id > ? ' : '';
    $params = [$postId];
    if ($since > 0) $params[] = $since;

    $rows = db_all(
        "SELECT c.*, u.name AS author_name, u.role AS author_role, u.points AS author_points
         FROM forum_comments c LEFT JOIN users u ON u.id = c.author_id
         WHERE c.post_id = ? $whereSince
         ORDER BY c.created_at ASC, c.id ASC LIMIT 500",
        $params
    );
    $likes = $rows ? db_all(
        'SELECT comment_id FROM forum_comment_likes WHERE user_id = ? AND comment_id IN (' . implode(',', array_fill(0, count($rows), '?')) . ')',
        array_merge([(int)$u['id']], array_map(fn($r)=>(int)$r['id'], $rows))
    ) : [];
    $likeSet = array_flip(array_map(fn($r)=>(int)$r['comment_id'], $likes));

    $maxId = $rows ? max(array_map(fn($r)=>(int)$r['id'], $rows)) : $since;

    json_ok([
        'comments' => array_map(fn($r) => format_comment($r, isset($likeSet[(int)$r['id']])), $rows),
        'cursor'   => $maxId,
    ]);
}

function format_comment(array $r, bool $liked = false): array {
    return [
        'id'         => (int)$r['id'],
        'postId'     => (int)$r['post_id'],
        'parentId'   => $r['parent_id'] !== null ? (int)$r['parent_id'] : null,
        'authorId'   => (int)$r['author_id'],
        'author'     => $r['author_name'] ?? 'Unknown',
        'authorRole' => $r['author_role'] ?? null,
        'content'    => $r['is_deleted'] ? '[komentar dihapus]' : $r['content'],
        'isDeleted'  => (bool)$r['is_deleted'],
        'likes'      => (int)$r['likes'],
        'isLiked'    => $liked,
        'createdAt'  => $r['created_at'],
        'updatedAt'  => $r['updated_at'],
    ];
}

function create_comment(string $postId): void {
    $u = require_auth();
    $postId = (int)$postId;
    $post = db_one('SELECT * FROM forum_posts WHERE id = ?', [$postId]);
    if (!$post) json_error('Post tidak ditemukan', 404);
    if ($post['is_locked']) json_error('Diskusi sudah dikunci', 403);

    $in = read_input();
    $content = sanitize_html((string)($in['content'] ?? ''));
    $parentId= isset($in['parentId']) && $in['parentId'] !== null && $in['parentId'] !== '' ? (int)$in['parentId'] : null;

    if (mb_strlen($content) < 2) json_error('Komentar terlalu pendek');
    if (mb_strlen($content) > 4000) json_error('Komentar terlalu panjang (max 4000 karakter)');
    if ($parentId !== null) {
        $parent = db_one('SELECT id, post_id, author_id FROM forum_comments WHERE id = ?', [$parentId]);
        if (!$parent || (int)$parent['post_id'] !== $postId) json_error('Komentar parent tidak valid');
    }

    db_exec(
        'INSERT INTO forum_comments (post_id, author_id, parent_id, content) VALUES (?,?,?,?)',
        [$postId, (int)$u['id'], $parentId, $content]
    );
    $id = db_last_id();
    db_exec('UPDATE forum_posts SET comments_count = comments_count + 1, last_activity = NOW() WHERE id = ?', [$postId]);

    award_points((int)$u['id'], points_for('forum_comment'), 'forum_comment', 'forum_comment', $id);

    // Notify post author (if different)
    if ((int)$post['author_id'] !== (int)$u['id']) {
        db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "comment", ?, ?, ?)',
            [(int)$post['author_id'], 'Komentar baru di post Anda', mb_substr($content, 0, 140), '/forum/' . $postId]);
    }
    // Notify parent comment author (reply notification)
    if (!empty($parent) && (int)$parent['author_id'] !== (int)$u['id']) {
        db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "comment", ?, ?, ?)',
            [(int)$parent['author_id'], $u['name'] . ' membalas komentar Anda', mb_substr($content, 0, 140), '/forum/' . $postId]);
    }
    audit_log('forum.comment_create', $id, 'forum_comment', "post=$postId parent=" . ($parentId ?? 'null'));

    $row = db_one('SELECT c.*, u.name AS author_name, u.role AS author_role FROM forum_comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.id = ?', [$id]);
    json_ok(['comment' => format_comment($row, false)]);
}

function update_comment(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM forum_comments WHERE id = ?', [$id]);
    if (!$row) json_error('Komentar tidak ditemukan', 404);
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    $in = read_input();
    $content = sanitize_html((string)($in['content'] ?? ''));
    if (mb_strlen($content) < 2) json_error('Komentar terlalu pendek');
    db_exec('UPDATE forum_comments SET content = ? WHERE id = ?', [$content, $id]);
    audit_log('forum.comment_update', $id, 'forum_comment');
    json_ok(['ok' => true]);
}

function delete_comment(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM forum_comments WHERE id = ?', [$id]);
    if (!$row) json_error('Komentar tidak ditemukan', 404);
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    // Soft delete to keep threading
    db_exec('UPDATE forum_comments SET is_deleted = 1, content = "" WHERE id = ?', [$id]);
    audit_log('forum.comment_delete', $id, 'forum_comment');
    json_ok(['ok' => true]);
}

function toggle_comment_like(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT author_id FROM forum_comments WHERE id = ?', [$id]);
    if (!$row) json_error('Komentar tidak ditemukan', 404);
    $exists = db_one('SELECT 1 FROM forum_comment_likes WHERE user_id = ? AND comment_id = ?', [(int)$u['id'], $id]);
    if ($exists) {
        db_exec('DELETE FROM forum_comment_likes WHERE user_id = ? AND comment_id = ?', [(int)$u['id'], $id]);
        db_exec('UPDATE forum_comments SET likes = GREATEST(0, likes - 1) WHERE id = ?', [$id]);
        json_ok(['liked' => false]);
    } else {
        db_exec('INSERT INTO forum_comment_likes (user_id, comment_id) VALUES (?, ?)', [(int)$u['id'], $id]);
        db_exec('UPDATE forum_comments SET likes = likes + 1 WHERE id = ?', [$id]);
        if ((int)$row['author_id'] !== (int)$u['id']) {
            award_points((int)$row['author_id'], points_for('comment_liked'), 'comment_liked', 'forum_comment', $id);
        }
        json_ok(['liked' => true]);
    }
}
