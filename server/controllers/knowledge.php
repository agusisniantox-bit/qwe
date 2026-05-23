<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/files.php';
require_once __DIR__ . '/../lib/points.php';
require_once __DIR__ . '/../lib/activity.php';
require_once __DIR__ . '/auth.php';

/**
 * Record a revision row for a knowledge item.
 */
function record_revision(int $knowledgeId, int $editorId, string $action, ?array $diff = null, ?string $note = null): void {
    try {
        db_exec(
            'INSERT INTO knowledge_revisions (knowledge_id, editor_id, action, diff, note, ip)
             VALUES (?,?,?,?,?,?)',
            [
                $knowledgeId,
                $editorId,
                $action,
                $diff ? json_encode($diff, JSON_UNESCAPED_UNICODE) : null,
                $note,
                client_ip(),
            ]
        );
        db_exec('UPDATE knowledge_items SET last_editor_id = ?, last_edit_note = ? WHERE id = ?',
            [$editorId, $note, $knowledgeId]);
    } catch (Throwable $e) {
        error_log('[KMS revision] ' . $e->getMessage());
    }
}

function list_knowledge(): void {
    // Public listing — guests see only published items. Authed users see more
    // depending on role.
    $u = auth_user();
    $q       = trim((string)($_GET['q'] ?? ''));
    $type    = (string)($_GET['type'] ?? '');
    $status  = (string)($_GET['status'] ?? '');
    $category= (string)($_GET['category'] ?? '');
    $sort    = (string)($_GET['sort'] ?? 'views');
    $limit   = min(200, max(1, (int)($_GET['limit'] ?? 60)));
    $offset  = max(0, (int)($_GET['offset'] ?? 0));
    $author  = (int)($_GET['author'] ?? 0);

    $where = ['1=1'];
    $params= [];
    if ($q) {
        $where[] = '(k.title LIKE ? OR k.description LIKE ? OR k.tags LIKE ?)';
        $like = '%' . str_replace(['%','_'], ['\%','\_'], $q) . '%';
        array_push($params, $like, $like, $like);
    }
    if ($type) {
        $where[] = 'k.type = ?'; $params[] = $type;
    }
    if ($author > 0) {
        $where[] = 'k.author_id = ?'; $params[] = $author;
    }
    // Status visibility rules:
    //   - guest (no auth)                → only published
    //   - reviewer/admin/super_admin     → can request any status, default published
    //   - regular user                   → published OR own items
    if ($status) {
        if (!$u) {
            // guests can only filter to published
            $status = 'published';
        } elseif (!role_at_least($u['role'] ?? 'pegawai', 'reviewer') && !in_array($status, ['published'], true)) {
            // non-reviewer asking for non-published: limit to own items
            $where[] = '(k.status = ? AND k.author_id = ?)';
            $params[] = $status; $params[] = (int)$u['id'];
            $status = null; // already added
        }
        if ($status !== null) { $where[] = 'k.status = ?'; $params[] = $status; }
    } else {
        if (!$u) {
            $where[] = 'k.status = "published"';
        } elseif (!role_at_least($u['role'] ?? 'pegawai', 'reviewer')) {
            $where[] = '(k.status = "published" OR k.author_id = ?)';
            $params[] = (int)$u['id'];
        }
    }
    if ($category) {
        $where[] = 'k.category = ?'; $params[] = $category;
    }
    $sortMap = [
        'views'     => 'k.views DESC',
        'downloads' => 'k.downloads DESC',
        'rating'    => '(k.rating_sum / NULLIF(k.rating_count,0)) DESC',
        'newest'    => 'k.created_at DESC',
    ];
    $orderBy = $sortMap[$sort] ?? 'k.views DESC';

    $rows = db_all(
        "SELECT k.*, u.name AS author_name, u.role AS author_role
         FROM knowledge_items k
         LEFT JOIN users u ON u.id = k.author_id
         WHERE " . implode(' AND ', $where) . "
         ORDER BY $orderBy LIMIT $limit OFFSET $offset",
        $params
    );

    $bookmarkSet = [];
    $favoriteSet = [];
    if ($u && $rows) {
        $userId = (int)$u['id'];
        $kids = array_map(fn($r) => (int)$r['id'], $rows);
        $place = implode(',', array_fill(0, count($kids), '?'));
        $bookmarks = db_all('SELECT knowledge_id FROM knowledge_bookmarks WHERE user_id = ? AND knowledge_id IN (' . $place . ')', array_merge([$userId], $kids));
        $favorites = db_all('SELECT knowledge_id FROM knowledge_favorites WHERE user_id = ? AND knowledge_id IN (' . $place . ')', array_merge([$userId], $kids));
        $bookmarkSet = array_flip(array_map(fn($r)=>(int)$r['knowledge_id'], $bookmarks));
        $favoriteSet = array_flip(array_map(fn($r)=>(int)$r['knowledge_id'], $favorites));
    }

    $total = (int)(db_one("SELECT COUNT(*) AS c FROM knowledge_items k WHERE " . implode(' AND ', $where), $params)['c'] ?? 0);

    json_ok([
        'items' => array_map(fn($r) => format_knowledge($r, $bookmarkSet, $favoriteSet), $rows),
        'total' => $total,
    ]);
}

function format_knowledge(array $r, array $bookmarkSet = [], array $favoriteSet = []): array {
    $tags = json_decode((string)($r['tags'] ?? ''), true) ?: [];
    $rating = ($r['rating_count'] ?? 0) > 0 ? round(((float)$r['rating_sum']) / ((int)$r['rating_count']), 2) : 0;
    $cfg = kms_config()['uploads'];
    $publicUrl = $cfg['public_url'] ?? '/uploads';
    return [
        'id'           => (int)$r['id'],
        'title'        => $r['title'],
        'description'  => $r['description'],
        'category'     => $r['category'],
        'type'         => $r['type'],
        'tags'         => $tags,
        'author'       => $r['author_name'] ?? 'Unknown',
        'authorId'     => (int)$r['author_id'],
        'authorRole'   => $r['author_role'] ?? null,
        'status'       => $r['status'],
        'source'       => $r['source'] ?? 'upload',
        'fileUrl'      => $r['source'] === 'url'
                          ? $r['file_url']
                          : ($r['file_path'] ? rtrim($publicUrl, '/') . '/' . ltrim((string)$r['file_path'], '/') : null),
        'fileOriginal' => $r['file_original'],
        'fileMime'     => $r['file_mime'],
        'fileSize'     => (int)($r['file_size'] ?? 0),
        'thumbnail'    => $r['thumbnail_path'] ? rtrim($publicUrl, '/') . '/' . ltrim((string)$r['thumbnail_path'], '/') : null,
        'version'      => $r['version'],
        'views'        => (int)$r['views'],
        'downloads'    => (int)$r['downloads'],
        'likes'        => (int)$r['likes'],
        'rating'       => $rating,
        'ratingCount'  => (int)$r['rating_count'],
        'commentsCount'=> (int)$r['comments_count'],
        'isBookmarked' => isset($bookmarkSet[(int)$r['id']]),
        'isFavorite'   => isset($favoriteSet[(int)$r['id']]),
        'isLiked'      => false,
        'reviewerId'   => $r['reviewer_id'] ? (int)$r['reviewer_id'] : null,
        'reviewNote'   => $r['review_note'] ?? null,
        'lastEditorId' => isset($r['last_editor_id']) && $r['last_editor_id'] ? (int)$r['last_editor_id'] : null,
        'lastEditNote' => $r['last_edit_note'] ?? null,
        'createdAt'    => $r['created_at'],
        'updatedAt'    => $r['updated_at'],
    ];
}

function get_knowledge(string $id): void {
    $u = auth_user();
    $row = db_one('SELECT k.*, u.name AS author_name, u.role AS author_role FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id WHERE k.id = ?', [(int)$id]);
    if (!$row) json_error('Knowledge tidak ditemukan', 404);
    // Visibility: published is public; non-published only visible to author/reviewer
    if ($row['status'] !== 'published') {
        if (!$u) json_error('Knowledge belum dipublikasikan', 403);
        if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'reviewer')) {
            json_error('Tidak diizinkan', 403);
        }
    }

    // Dedup view counter: same user/IP within last 30 minutes does not count
    $userId = $u ? (int)$u['id'] : null;
    $dupKey = $userId
        ? db_one('SELECT id FROM knowledge_views_log WHERE knowledge_id = ? AND user_id = ? AND created_at > (NOW() - INTERVAL 30 MINUTE) LIMIT 1', [(int)$id, $userId])
        : db_one('SELECT id FROM knowledge_views_log WHERE knowledge_id = ? AND user_id IS NULL AND ip = ? AND created_at > (NOW() - INTERVAL 30 MINUTE) LIMIT 1', [(int)$id, client_ip()]);
    if (!$dupKey) {
        db_exec('INSERT INTO knowledge_views_log (knowledge_id, user_id, ip, user_agent) VALUES (?,?,?,?)',
            [(int)$id, $userId, client_ip(), substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 500)]);
        db_exec('UPDATE knowledge_items SET views = views + 1 WHERE id = ?', [(int)$id]);
        $row['views'] = (int)$row['views'] + 1;
    }
    if ($u) log_activity('knowledge.view', 'knowledge', (int)$id);

    // Include flags for the user's own bookmark/favorite/like state
    $bookmarkSet = []; $favoriteSet = [];
    $isLiked = false;
    if ($u) {
        $bm = db_one('SELECT 1 FROM knowledge_bookmarks WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], (int)$id]);
        if ($bm) $bookmarkSet[(int)$id] = true;
        $fv = db_one('SELECT 1 FROM knowledge_favorites WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], (int)$id]);
        if ($fv) $favoriteSet[(int)$id] = true;
        $lk = db_one('SELECT 1 FROM knowledge_likes WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], (int)$id]);
        $isLiked = (bool)$lk;
    }
    $item = format_knowledge($row, $bookmarkSet, $favoriteSet);
    $item['isLiked'] = $isLiked;
    json_ok(['item' => $item]);
}

/**
 * GET /api/knowledge/pending — admin/reviewer pending approval queue.
 */
function list_pending_knowledge(): void {
    require_role('reviewer');
    $rows = db_all(
        "SELECT k.*, u.name AS author_name, u.role AS author_role
         FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id
         WHERE k.status IN ('review','draft') ORDER BY k.created_at ASC LIMIT 200"
    );
    json_ok([
        'items' => array_map(fn($r) => format_knowledge($r, [], []), $rows),
        'total' => count($rows),
    ]);
}

/**
 * GET /api/knowledge/{id}/revisions — list of revisions on this knowledge.
 *   Visible to all authenticated users (transparency).
 */
function list_revisions(string $id): void {
    require_auth();
    $rows = db_all(
        'SELECT r.id, r.action, r.diff, r.note, r.ip, r.created_at,
                u.name AS editor_name, u.role AS editor_role, u.id AS editor_id
         FROM knowledge_revisions r LEFT JOIN users u ON u.id = r.editor_id
         WHERE r.knowledge_id = ? ORDER BY r.id DESC LIMIT 100',
        [(int)$id]
    );
    json_ok([
        'revisions' => array_map(function($r) {
            return [
                'id'         => (int)$r['id'],
                'action'     => $r['action'],
                'diff'       => $r['diff'] ? json_decode((string)$r['diff'], true) : null,
                'note'       => $r['note'],
                'ip'         => $r['ip'],
                'editorId'   => (int)$r['editor_id'],
                'editorName' => $r['editor_name'],
                'editorRole' => $r['editor_role'],
                'createdAt'  => $r['created_at'],
            ];
        }, $rows),
    ]);
}

/**
 * Create knowledge. Supports both file upload (multipart) and URL (for video).
 *
 * Multipart fields: title, description, category, type, tags[], source, file_url, file (binary)
 */
function create_knowledge(): void {
    $u = require_auth();
    // Accept multipart and JSON. If JSON, source is 'url' (no file).
    $isMultipart = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') !== false;
    $in = $isMultipart ? $_POST : read_input();

    $title       = trim((string)($in['title'] ?? ''));
    $description = trim((string)($in['description'] ?? ''));
    $category    = trim((string)($in['category'] ?? ''));
    $type        = (string)($in['type'] ?? 'modul');
    $tags_raw    = $in['tags'] ?? [];
    $source      = (string)($in['source'] ?? 'upload');
    $file_url    = trim((string)($in['file_url'] ?? ''));
    $version     = trim((string)($in['version'] ?? '1.0'));

    if ($title === '' || mb_strlen($title) < 3) json_error('Judul wajib (min 3 karakter)');
    $valid_types = ['modul','sop','video','best_practice','inovasi','artikel','faq','template','presentasi'];
    if (!in_array($type, $valid_types, true)) json_error('Jenis knowledge tidak valid');
    if (!in_array($source, ['upload','url'], true)) $source = 'upload';

    $tags = is_array($tags_raw) ? $tags_raw : array_filter(array_map('trim', explode(',', (string)$tags_raw)));
    $tagsJson = json_encode(array_values(array_filter(array_map('strval', $tags))), JSON_UNESCAPED_UNICODE);

    $file_meta = null;
    $extracted = '';

    if ($source === 'url') {
        // URL only allowed for video knowledge
        if ($type !== 'video') json_error('Mode URL hanya tersedia untuk jenis Video');
        if (!filter_var($file_url, FILTER_VALIDATE_URL)) json_error('URL video tidak valid');
        // Allowed hosts/patterns
        $okUrl = preg_match('#^https?://(?:www\.)?(?:youtube\.com|youtu\.be|vimeo\.com|.*\.(?:mp4|webm|mov)$)#i', $file_url);
        if (!$okUrl) json_error('URL video harus dari YouTube/Vimeo atau direct MP4/WebM/MOV');
    } else {
        if (empty($_FILES['file'])) json_error('File wajib diunggah (atau pilih mode URL untuk video)');
        try {
            $file_meta = store_uploaded_file($_FILES['file'], $type, 'knowledge');
        } catch (Throwable $e) {
            json_error($e->getMessage(), 400);
        }
        $abs = rtrim(kms_config()['uploads']['dir'], '/') . '/' . $file_meta['relpath'];
        $extracted = extract_text_from_file($abs, $file_meta['mime'], $file_meta['ext']);
    }

    db_exec(
        'INSERT INTO knowledge_items
         (title, description, category, type, tags, author_id, status, source, file_path, file_original, file_mime, file_size, file_url, extracted_text, version)
         VALUES (?,?,?,?,?,?,?, ?,?,?,?,?,?,?,?)',
        [
            $title, $description, $category ?: null, $type, $tagsJson,
            (int)$u['id'], 'review',
            $source,
            $file_meta['relpath'] ?? null,
            $file_meta['original'] ?? null,
            $file_meta['mime'] ?? null,
            $file_meta['size'] ?? 0,
            $source === 'url' ? $file_url : null,
            $extracted ?: null,
            $version ?: '1.0',
        ]
    );
    $id = db_last_id();

    award_points((int)$u['id'], points_for('upload_knowledge'), 'upload_knowledge', 'knowledge', $id);
    audit_log('knowledge.create', $id, 'knowledge', "title=$title");
    record_revision($id, (int)$u['id'], 'create', null, "Knowledge dibuat: $title");
    log_activity('knowledge.create', 'knowledge', $id, "title=$title");

    json_ok(['item' => format_knowledge(db_one('SELECT k.*, u.name AS author_name, u.role AS author_role FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id WHERE k.id = ?', [$id]))]);
}

function update_knowledge(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row) json_error('Knowledge tidak ditemukan', 404);
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'reviewer')) {
        json_error('Tidak diizinkan', 403);
    }
    $in = read_input();
    $note = trim((string)($in['note'] ?? ''));
    $fields = []; $params = []; $diff = [];
    foreach (['title','description','category','version'] as $k) {
        if (isset($in[$k])) {
            $newVal = trim((string)$in[$k]);
            if ((string)$row[$k] !== $newVal) {
                $diff[$k] = ['from' => (string)$row[$k], 'to' => $newVal];
                $fields[] = "$k = ?"; $params[] = $newVal;
            }
        }
    }
    if (isset($in['tags'])) {
        $tags = is_array($in['tags']) ? $in['tags'] : array_filter(array_map('trim', explode(',', (string)$in['tags'])));
        $tagsJson = json_encode(array_values($tags), JSON_UNESCAPED_UNICODE);
        if ((string)$row['tags'] !== $tagsJson) {
            $diff['tags'] = ['from' => json_decode((string)$row['tags'], true) ?: [], 'to' => array_values($tags)];
            $fields[] = 'tags = ?'; $params[] = $tagsJson;
        }
    }
    // After an edit by author, knowledge needs re-review
    $authorEdit = ((int)$row['author_id'] === (int)$u['id']);
    if (!empty($diff) && $authorEdit && in_array($row['status'], ['published','rejected'], true)) {
        $fields[] = 'status = ?'; $params[] = 'review';
        $diff['status'] = ['from' => $row['status'], 'to' => 'review'];
    }
    if (!$fields) json_error('Tidak ada perubahan');
    $params[] = $id;
    db_exec('UPDATE knowledge_items SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);

    audit_log('knowledge.update', $id, 'knowledge');
    record_revision($id, (int)$u['id'], 'update', $diff, $note ?: 'Revisi knowledge');
    log_activity('knowledge.update', 'knowledge', $id, $note ?: null);

    // Notify author if revisor is admin/reviewer (not the author)
    if (!$authorEdit) {
        db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "system", ?, ?, ?)',
            [(int)$row['author_id'], 'Knowledge Anda direvisi', "\"{$row['title']}\" telah diedit oleh reviewer/admin." . ($note ? " Catatan: $note" : ''), '/knowledge/' . $id]);
    }

    json_ok(['item' => format_knowledge(db_one('SELECT k.*, u.name AS author_name, u.role AS author_role FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id WHERE k.id = ?', [$id]))]);
}

function delete_knowledge(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row) json_error('Knowledge tidak ditemukan', 404);
    // Author can delete own knowledge; reviewer/admin can delete any
    if ((int)$row['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'reviewer')) {
        json_error('Tidak diizinkan', 403);
    }
    record_revision($id, (int)$u['id'], 'delete', null, "Knowledge dihapus: " . ($row['title'] ?? ''));
    if (!empty($row['file_path'])) delete_uploaded((string)$row['file_path']);
    db_exec('DELETE FROM knowledge_items WHERE id = ?', [$id]);
    audit_log('knowledge.delete', $id, 'knowledge');
    log_activity('knowledge.delete', 'knowledge', $id, $row['title'] ?? null);
    json_ok(['message' => 'Knowledge dihapus']);
}

function toggle_like(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $exists = db_one('SELECT 1 FROM knowledge_likes WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
    if ($exists) {
        db_exec('DELETE FROM knowledge_likes WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
        db_exec('UPDATE knowledge_items SET likes = GREATEST(0, likes - 1) WHERE id = ?', [$id]);
        json_ok(['liked' => false]);
    } else {
        db_exec('INSERT INTO knowledge_likes (user_id, knowledge_id) VALUES (?, ?)', [(int)$u['id'], $id]);
        db_exec('UPDATE knowledge_items SET likes = likes + 1 WHERE id = ?', [$id]);
        json_ok(['liked' => true]);
    }
}

function toggle_bookmark(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $exists = db_one('SELECT 1 FROM knowledge_bookmarks WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
    if ($exists) {
        db_exec('DELETE FROM knowledge_bookmarks WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
        json_ok(['bookmarked' => false]);
    } else {
        db_exec('INSERT INTO knowledge_bookmarks (user_id, knowledge_id) VALUES (?, ?)', [(int)$u['id'], $id]);
        json_ok(['bookmarked' => true]);
    }
}

function toggle_favorite(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $exists = db_one('SELECT 1 FROM knowledge_favorites WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
    if ($exists) {
        db_exec('DELETE FROM knowledge_favorites WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
        json_ok(['favorite' => false]);
    } else {
        db_exec('INSERT INTO knowledge_favorites (user_id, knowledge_id) VALUES (?, ?)', [(int)$u['id'], $id]);
        json_ok(['favorite' => true]);
    }
}

function register_download(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row || $row['status'] !== 'published') json_error('Knowledge tidak ditemukan', 404);
    db_exec('INSERT INTO knowledge_downloads (user_id, knowledge_id, ip) VALUES (?,?,?)', [(int)$u['id'], $id, client_ip()]);
    db_exec('UPDATE knowledge_items SET downloads = downloads + 1 WHERE id = ?', [$id]);
    // Reward author (skip if author downloads their own)
    if ((int)$row['author_id'] !== (int)$u['id']) {
        award_points((int)$row['author_id'], points_for('download_received'), 'download_received', 'knowledge', $id);
    }
    log_activity('knowledge.download', 'knowledge', $id, $row['title']);
    json_ok(['ok' => true]);
}

function rate(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $in = read_input();
    $rating = (int)($in['rating'] ?? 0);
    if ($rating < 1 || $rating > 5) json_error('Rating harus 1-5');
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row || $row['status'] !== 'published') json_error('Knowledge tidak ditemukan', 404);
    $prev = db_one('SELECT rating FROM knowledge_ratings WHERE user_id = ? AND knowledge_id = ?', [(int)$u['id'], $id]);
    if ($prev) {
        $diff = $rating - (int)$prev['rating'];
        db_exec('UPDATE knowledge_ratings SET rating = ? WHERE user_id = ? AND knowledge_id = ?', [$rating, (int)$u['id'], $id]);
        db_exec('UPDATE knowledge_items SET rating_sum = rating_sum + ? WHERE id = ?', [$diff, $id]);
    } else {
        db_exec('INSERT INTO knowledge_ratings (user_id, knowledge_id, rating) VALUES (?,?,?)', [(int)$u['id'], $id, $rating]);
        db_exec('UPDATE knowledge_items SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', [$rating, $id]);
        if ($rating >= 4 && (int)$row['author_id'] !== (int)$u['id']) {
            award_points((int)$row['author_id'], points_for('rating_received'), 'rating_received', 'knowledge', $id);
        }
    }
    json_ok(['ok' => true]);
}

function publish(string $id): void {
    $admin = require_role('reviewer');
    $id = (int)$id;
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row) json_error('Knowledge tidak ditemukan', 404);
    db_exec('UPDATE knowledge_items SET status = "published", reviewer_id = ? WHERE id = ?', [(int)$admin['id'], $id]);
    award_points((int)$row['author_id'], points_for('knowledge_published'), 'knowledge_published', 'knowledge', $id);
    db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "approval", ?, ?, ?)',
        [(int)$row['author_id'], 'Knowledge dipublikasikan', "\"{$row['title']}\" telah disetujui dan dipublikasikan.", '/knowledge/' . $id]);
    audit_log('knowledge.publish', $id, 'knowledge');
    record_revision($id, (int)$admin['id'], 'publish', ['status' => ['from' => $row['status'], 'to' => 'published']], 'Disetujui & dipublikasikan');
    log_activity('knowledge.publish', 'knowledge', $id, $row['title']);
    json_ok(['ok' => true]);
}

function reject(string $id): void {
    $admin = require_role('reviewer');
    $id = (int)$id;
    $in = read_input();
    $note = trim((string)($in['note'] ?? 'Tidak memenuhi kriteria'));
    $row = db_one('SELECT * FROM knowledge_items WHERE id = ?', [$id]);
    if (!$row) json_error('Knowledge tidak ditemukan', 404);
    db_exec('UPDATE knowledge_items SET status = "rejected", reviewer_id = ?, review_note = ? WHERE id = ?', [(int)$admin['id'], $note, $id]);
    db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "approval", ?, ?, ?)',
        [(int)$row['author_id'], 'Knowledge ditolak', "\"{$row['title']}\" ditolak. Alasan: $note", '/knowledge/' . $id]);
    audit_log('knowledge.reject', $id, 'knowledge', "note=$note");
    record_revision($id, (int)$admin['id'], 'reject', ['status' => ['from' => $row['status'], 'to' => 'rejected']], $note);
    log_activity('knowledge.reject', 'knowledge', $id, $note);
    json_ok(['ok' => true]);
}

/* ───────── Knowledge Comments ───────── */

/**
 * GET /api/knowledge/{id}/comments?since=N
 *   Public-readable for published knowledge. Returns flat list (frontend builds tree).
 */
function list_knowledge_comments(string $id): void {
    $id = (int)$id;
    $since = (int)($_GET['since'] ?? 0);

    // Verify knowledge exists & visible (published OR auth user is author/reviewer)
    $u = auth_user();
    $k = db_one('SELECT id, status, author_id FROM knowledge_items WHERE id = ?', [$id]);
    if (!$k) json_error('Knowledge tidak ditemukan', 404);
    if ($k['status'] !== 'published') {
        if (!$u || ((int)$k['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'reviewer'))) {
            json_error('Tidak diizinkan', 403);
        }
    }

    $rows = db_all(
        'SELECT c.id, c.knowledge_id, c.author_id, c.parent_id, c.content, c.likes, c.is_deleted,
                c.created_at, c.updated_at, u.name AS author_name, u.role AS author_role
         FROM knowledge_comments c LEFT JOIN users u ON u.id = c.author_id
         WHERE c.knowledge_id = ? AND c.id > ? ORDER BY c.id ASC LIMIT 500',
        [$id, $since]
    );

    // Determine which comments the current user has liked (if any)
    $likedSet = [];
    if ($u && $rows) {
        $cids = array_map(fn($r) => (int)$r['id'], $rows);
        $place = implode(',', array_fill(0, count($cids), '?'));
        $likes = db_all('SELECT comment_id FROM knowledge_comment_likes WHERE user_id = ? AND comment_id IN (' . $place . ')',
            array_merge([(int)$u['id']], $cids));
        $likedSet = array_flip(array_map(fn($r) => (int)$r['comment_id'], $likes));
    }

    $maxId = $rows ? (int)end($rows)['id'] : $since;
    json_ok([
        'comments' => array_map(function($r) use ($likedSet) {
            return [
                'id'         => (int)$r['id'],
                'knowledgeId'=> (int)$r['knowledge_id'],
                'authorId'   => (int)$r['author_id'],
                'parentId'   => $r['parent_id'] ? (int)$r['parent_id'] : null,
                'author'     => $r['author_name'] ?? 'Pengguna',
                'authorRole' => $r['author_role'] ?? null,
                'content'    => $r['is_deleted'] ? '' : (string)$r['content'],
                'isDeleted'  => (bool)(int)$r['is_deleted'],
                'likes'      => (int)$r['likes'],
                'isLiked'    => isset($likedSet[(int)$r['id']]),
                'createdAt'  => $r['created_at'],
                'updatedAt'  => $r['updated_at'],
            ];
        }, $rows),
        'cursor' => $maxId,
    ]);
}

/**
 * POST /api/knowledge/{id}/comments  body: { content, parentId? }
 */
function create_knowledge_comment(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    $in = read_input();
    $content = trim((string)($in['content'] ?? ''));
    $parentId = isset($in['parentId']) && $in['parentId'] ? (int)$in['parentId'] : null;

    if (mb_strlen($content) < 2) json_error('Komentar terlalu pendek');
    if (mb_strlen($content) > 5000) json_error('Komentar terlalu panjang (max 5000 karakter)');

    $k = db_one('SELECT id, status, title, author_id FROM knowledge_items WHERE id = ?', [$id]);
    if (!$k || $k['status'] !== 'published') json_error('Knowledge belum dipublikasikan', 404);

    if ($parentId) {
        $parent = db_one('SELECT id, knowledge_id FROM knowledge_comments WHERE id = ?', [$parentId]);
        if (!$parent || (int)$parent['knowledge_id'] !== $id) json_error('Komentar parent tidak valid');
    }

    db_exec('INSERT INTO knowledge_comments (knowledge_id, author_id, parent_id, content) VALUES (?,?,?,?)',
        [$id, (int)$u['id'], $parentId, $content]);
    $cid = db_last_id();
    db_exec('UPDATE knowledge_items SET comments_count = comments_count + 1 WHERE id = ?', [$id]);

    // Notify author of knowledge (if not commenting on own item)
    if ((int)$k['author_id'] !== (int)$u['id']) {
        db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "comment", ?, ?, ?)',
            [(int)$k['author_id'], 'Komentar baru di knowledge Anda', "{$u['name']} berkomentar di \"{$k['title']}\"", '/knowledge/' . $id]);
    }

    log_activity('knowledge.comment', 'knowledge', $id);

    $row = db_one(
        'SELECT c.*, u.name AS author_name, u.role AS author_role
         FROM knowledge_comments c LEFT JOIN users u ON u.id = c.author_id
         WHERE c.id = ?', [$cid]
    );
    json_ok([
        'comment' => [
            'id'         => (int)$row['id'],
            'knowledgeId'=> (int)$row['knowledge_id'],
            'authorId'   => (int)$row['author_id'],
            'parentId'   => $row['parent_id'] ? (int)$row['parent_id'] : null,
            'author'     => $row['author_name'],
            'authorRole' => $row['author_role'],
            'content'    => $row['content'],
            'isDeleted'  => false,
            'likes'      => 0,
            'isLiked'    => false,
            'createdAt'  => $row['created_at'],
            'updatedAt'  => $row['updated_at'],
        ]
    ]);
}

/**
 * DELETE /api/knowledge/comments/{cid}
 *   Author of comment OR admin may delete (soft-delete to keep thread shape).
 */
function delete_knowledge_comment(string $cid): void {
    $u = require_auth();
    $cid = (int)$cid;
    $c = db_one('SELECT * FROM knowledge_comments WHERE id = ?', [$cid]);
    if (!$c) json_error('Komentar tidak ditemukan', 404);
    if ((int)$c['author_id'] !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    db_exec('UPDATE knowledge_comments SET is_deleted = 1, content = "" WHERE id = ?', [$cid]);
    db_exec('UPDATE knowledge_items SET comments_count = GREATEST(0, comments_count - 1) WHERE id = ?', [(int)$c['knowledge_id']]);
    log_activity('knowledge.comment_delete', 'knowledge_comment', $cid);
    json_ok(['ok' => true]);
}

/**
 * POST /api/knowledge/comments/{cid}/like — toggle like.
 */
function toggle_knowledge_comment_like(string $cid): void {
    $u = require_auth();
    $cid = (int)$cid;
    $exists = db_one('SELECT 1 FROM knowledge_comment_likes WHERE user_id = ? AND comment_id = ?', [(int)$u['id'], $cid]);
    if ($exists) {
        db_exec('DELETE FROM knowledge_comment_likes WHERE user_id = ? AND comment_id = ?', [(int)$u['id'], $cid]);
        db_exec('UPDATE knowledge_comments SET likes = GREATEST(0, likes - 1) WHERE id = ?', [$cid]);
        json_ok(['liked' => false]);
    } else {
        db_exec('INSERT INTO knowledge_comment_likes (user_id, comment_id) VALUES (?, ?)', [(int)$u['id'], $cid]);
        db_exec('UPDATE knowledge_comments SET likes = likes + 1 WHERE id = ?', [$cid]);
        json_ok(['liked' => true]);
    }
}
