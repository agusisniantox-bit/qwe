<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/points.php';
require_once __DIR__ . '/auth.php';

function list_users(): void {
    $admin = require_role('admin');
    $q     = trim((string)($_GET['q'] ?? ''));
    $status= (string)($_GET['status'] ?? '');
    $role  = (string)($_GET['role'] ?? '');
    $limit = min(200, max(1, (int)($_GET['limit'] ?? 100)));
    $offset= max(0, (int)($_GET['offset'] ?? 0));

    $where = ['1=1'];
    $params= [];
    if ($q) {
        $where[] = '(name LIKE ? OR email LIKE ? OR department LIKE ?)';
        $like = '%' . str_replace(['%','_'], ['\%','\_'], $q) . '%';
        array_push($params, $like, $like, $like);
    }
    if ($status && in_array($status, ['pending','active','inactive','rejected'], true)) {
        $where[] = 'status = ?'; $params[] = $status;
    }
    if ($role) {
        $where[] = 'role = ?'; $params[] = $role;
    }

    $rows = db_all(
        "SELECT u.*, (SELECT COUNT(*) FROM knowledge_items k WHERE k.author_id = u.id) AS docs_count
         FROM users u WHERE " . implode(' AND ', $where) .
        " ORDER BY u.created_at DESC LIMIT $limit OFFSET $offset",
        $params
    );
    $total = (int)(db_one("SELECT COUNT(*) AS c FROM users u WHERE " . implode(' AND ', $where), $params)['c'] ?? 0);

    json_ok([
        'users' => array_map(function($u) {
            $base = sanitize_user_row($u);
            $base['docsCount'] = (int)($u['docs_count'] ?? 0);
            return $base;
        }, $rows),
        'total' => $total,
    ]);
}

function list_pending(): void {
    $admin = require_role('admin');
    $rows = db_all("SELECT * FROM users WHERE status='pending' ORDER BY created_at ASC");
    json_ok(['users' => array_map('sanitize_user_row', $rows)]);
}

function top_contributors(): void {
    // public-ish (auth still required to avoid scraping)
    require_auth();
    $rows = db_all(
        "SELECT u.id, u.name, u.role, u.position, u.department, u.points, u.avatar_path,
                (SELECT COUNT(*) FROM knowledge_items k WHERE k.author_id = u.id AND k.status='published') AS docs
         FROM users u WHERE u.status='active'
         ORDER BY u.points DESC, docs DESC LIMIT 10"
    );
    json_ok(['contributors' => array_map(function($u){
        return [
            'id' => (int)$u['id'],
            'name' => $u['name'],
            'role' => $u['role'],
            'position' => $u['position'],
            'department' => $u['department'],
            'points' => (int)$u['points'],
            'docs' => (int)$u['docs'],
            'avatar' => $u['avatar_path'] ? '/uploads/' . ltrim((string)$u['avatar_path'],'/') : null,
        ];
    }, $rows)]);
}

function get_user(string $id): void {
    require_auth();
    $row = db_one('SELECT * FROM users WHERE id = ?', [(int)$id]);
    if (!$row) json_error('User tidak ditemukan', 404);
    $u = sanitize_user_row($row);
    $u['docsCount'] = (int)(db_one('SELECT COUNT(*) AS c FROM knowledge_items WHERE author_id = ?', [(int)$id])['c'] ?? 0);
    json_ok(['user' => $u]);
}

function create_user(): void {
    $admin = require_role('admin');
    $in = read_input();
    $name      = trim((string)($in['name'] ?? ''));
    $email     = trim(strtolower((string)($in['email'] ?? '')));
    $password  = (string)($in['password'] ?? '');
    $role      = (string)($in['role'] ?? 'pegawai');
    $department= trim((string)($in['department'] ?? ''));
    $position  = trim((string)($in['position'] ?? ''));
    $nip       = trim((string)($in['nip'] ?? ''));
    $phone     = trim((string)($in['phone'] ?? ''));
    $status    = (string)($in['status'] ?? 'active');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_error('Email tidak valid');
    if (mb_strlen($name) < 2) json_error('Nama wajib diisi');
    if (strlen($password) < 8) json_error('Password minimal 8 karakter');

    $valid_roles = ['super_admin','admin','widyaiswara','pegawai','reviewer','pimpinan','guest'];
    if (!in_array($role, $valid_roles, true)) json_error('Role tidak valid');
    if (!in_array($status, ['pending','active','inactive','rejected'], true)) $status = 'active';

    if ($role === 'super_admin' && $admin['role'] !== 'super_admin') {
        json_error('Hanya super admin yang dapat membuat super admin', 403);
    }

    $exists = db_one('SELECT id FROM users WHERE email = ? LIMIT 1', [$email]);
    if ($exists) json_error('Email sudah terdaftar', 409);

    db_exec(
        'INSERT INTO users (name, email, password_hash, role, department, position, nip, phone, status, approved_by, approved_at)
         VALUES (?,?,?,?,?,?,?,?,?,?, NOW())',
        [$name, $email, password_hash($password, PASSWORD_ARGON2ID), $role, $department ?: null, $position ?: null, $nip ?: null, $phone ?: null, $status, (int)$admin['id']]
    );
    $id = db_last_id();
    audit_log('user.create', $id, 'user', "name=$name");
    json_ok(['user' => sanitize_user_row(db_one('SELECT * FROM users WHERE id = ?', [$id]))]);
}

function update_user(string $id): void {
    $admin = require_role('admin');
    $id = (int)$id;
    $row = db_one('SELECT * FROM users WHERE id = ?', [$id]);
    if (!$row) json_error('User tidak ditemukan', 404);

    if ($row['role'] === 'super_admin' && $admin['role'] !== 'super_admin') {
        json_error('Tidak diizinkan mengubah super admin', 403);
    }

    $in = read_input();
    $fields = [];
    $params = [];
    foreach (['name','department','position','phone','nip'] as $k) {
        if (array_key_exists($k, $in)) {
            $fields[] = "$k = ?";
            $params[] = trim((string)$in[$k]);
        }
    }
    if (isset($in['role'])) {
        $valid_roles = ['super_admin','admin','widyaiswara','pegawai','reviewer','pimpinan','guest'];
        if (!in_array($in['role'], $valid_roles, true)) json_error('Role tidak valid');
        if ($in['role'] === 'super_admin' && $admin['role'] !== 'super_admin') {
            json_error('Hanya super admin yang dapat mempromosikan ke super admin', 403);
        }
        $fields[] = 'role = ?'; $params[] = $in['role'];
    }
    if (isset($in['status'])) {
        if (!in_array($in['status'], ['pending','active','inactive','rejected'], true)) json_error('Status tidak valid');
        $fields[] = 'status = ?'; $params[] = $in['status'];
    }
    if (isset($in['password']) && $in['password'] !== '') {
        if (strlen($in['password']) < 8) json_error('Password minimal 8 karakter');
        $fields[] = 'password_hash = ?'; $params[] = password_hash($in['password'], PASSWORD_ARGON2ID);
    }
    if (!$fields) json_error('Tidak ada perubahan');
    $params[] = $id;
    db_exec('UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);
    audit_log('user.update', $id, 'user');
    json_ok(['user' => sanitize_user_row(db_one('SELECT * FROM users WHERE id = ?', [$id]))]);
}

function delete_user(string $id): void {
    $admin = require_role('admin');
    $id = (int)$id;
    if ($id === (int)$admin['id']) json_error('Tidak dapat menghapus diri sendiri', 400);
    $row = db_one('SELECT id, role FROM users WHERE id = ?', [$id]);
    if (!$row) json_error('User tidak ditemukan', 404);
    if ($row['role'] === 'super_admin' && $admin['role'] !== 'super_admin') {
        json_error('Tidak diizinkan menghapus super admin', 403);
    }
    db_exec('DELETE FROM users WHERE id = ?', [$id]);
    audit_log('user.delete', $id, 'user');
    json_ok(['message' => 'User dihapus']);
}

function approve_user(string $id): void {
    $admin = require_role('admin');
    $id = (int)$id;
    $row = db_one('SELECT * FROM users WHERE id = ?', [$id]);
    if (!$row) json_error('User tidak ditemukan', 404);
    if ($row['status'] === 'active') json_error('User sudah aktif', 400);

    db_exec('UPDATE users SET status = "active", approved_by = ?, approved_at = NOW(), status_reason = NULL WHERE id = ?', [(int)$admin['id'], $id]);
    db_exec(
        'INSERT INTO notifications (user_id, type, title, message) VALUES (?, "approval", ?, ?)',
        [$id, 'Akun Anda telah disetujui', 'Selamat! Akun Anda telah disetujui admin dan dapat digunakan untuk login.']
    );
    award_points($id, points_for('register_approved'), 'register_approved', 'user', $id);
    audit_log('user.approve', $id, 'user');
    json_ok(['user' => sanitize_user_row(db_one('SELECT * FROM users WHERE id = ?', [$id]))]);
}

function reject_user(string $id): void {
    $admin = require_role('admin');
    $id = (int)$id;
    $in = read_input();
    $reason = trim((string)($in['reason'] ?? 'Tidak memenuhi kriteria'));
    $row = db_one('SELECT * FROM users WHERE id = ?', [$id]);
    if (!$row) json_error('User tidak ditemukan', 404);

    db_exec('UPDATE users SET status = "rejected", status_reason = ? WHERE id = ?', [$reason, $id]);
    db_exec(
        'INSERT INTO notifications (user_id, type, title, message) VALUES (?, "approval", ?, ?)',
        [$id, 'Pendaftaran ditolak', "Pendaftaran Anda ditolak. Alasan: $reason"]
    );
    audit_log('user.reject', $id, 'user', "reason=$reason");
    json_ok(['message' => 'Pendaftaran ditolak']);
}

function user_points_log(string $id): void {
    $u = require_auth();
    $id = (int)$id;
    if ($id !== (int)$u['id'] && !role_at_least($u['role'], 'admin')) {
        json_error('Tidak diizinkan', 403);
    }
    $rows = db_all('SELECT id, points, reason, ref_type, ref_id, created_at FROM points_log WHERE user_id = ? ORDER BY id DESC LIMIT 100', [$id]);
    json_ok(['log' => $rows]);
}
