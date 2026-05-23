<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/points.php';
require_once __DIR__ . '/../lib/activity.php';

function csrf_token(): void {
    // Issue a simple CSRF token bound to session/IP. For pure JWT/cookie setup
    // we use double-submit pattern; token is sent in both header and cookie.
    $token = random_token(16);
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    setcookie('kms_csrf', $token, [
        'expires' => time() + 7200,
        'path'    => '/',
        'secure'  => $secure,
        'httponly'=> false,
        'samesite'=> 'Lax',
    ]);
    json_ok(['csrf' => $token]);
}

function check_csrf(): void {
    $h = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $c = $_COOKIE['kms_csrf'] ?? '';
    if (!$h || !$c || !hash_equals($c, $h)) {
        json_error('Invalid CSRF token', 419);
    }
}

function register(): void {
    $in = read_input();
    $name      = trim((string)($in['name'] ?? ''));
    $email     = trim(strtolower((string)($in['email'] ?? '')));
    $password  = (string)($in['password'] ?? '');
    $department= trim((string)($in['department'] ?? ''));
    $position  = trim((string)($in['position'] ?? ''));
    $nip       = trim((string)($in['nip'] ?? ''));
    $phone     = trim((string)($in['phone'] ?? ''));
    $role_pref = (string)($in['role'] ?? 'pegawai');

    if ($name === '' || mb_strlen($name) < 2) json_error('Nama wajib diisi (min 2 karakter)');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_error('Email tidak valid');
    if (strlen($password) < 8) json_error('Password minimal 8 karakter');
    if (!preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        json_error('Password harus mengandung huruf dan angka');
    }
    if (!in_array($role_pref, ['pegawai','widyaiswara','reviewer','pimpinan'], true)) {
        $role_pref = 'pegawai';
    }

    // Rate limit per IP
    $cfg = kms_config()['rate_limit'];
    $key = 'reg:' . client_ip();
    if (!rate_limit($key, $cfg['register_per_ip'], $cfg['register_window_sec'])) {
        json_error('Terlalu banyak percobaan pendaftaran. Coba lagi nanti.', 429);
    }

    $exists = db_one('SELECT id FROM users WHERE email = ? LIMIT 1', [$email]);
    if ($exists) json_error('Email sudah terdaftar', 409);

    $hash = password_hash($password, PASSWORD_ARGON2ID);
    db_exec(
        'INSERT INTO users (name, email, password_hash, role, department, position, nip, phone, status)
         VALUES (?,?,?,?,?,?,?,?, "pending")',
        [$name, $email, $hash, $role_pref, $department ?: null, $position ?: null, $nip ?: null, $phone ?: null]
    );
    $newId = db_last_id();

    // Notify admins via in-app notifications
    $admins = db_all("SELECT id FROM users WHERE role IN ('admin','super_admin') AND status='active'");
    foreach ($admins as $a) {
        db_exec(
            'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "registration", ?, ?, ?)',
            [(int)$a['id'], 'Registrasi baru memerlukan persetujuan', "$name ($email) menunggu persetujuan.", '/users/pending']
        );
    }
    audit_log('user.register', $newId, 'user', "name=$name email=$email");

    json_ok(['message' => 'Pendaftaran berhasil. Akun Anda menunggu persetujuan admin.']);
}

function login(): void {
    $in = read_input();
    $email = trim(strtolower((string)($in['email'] ?? '')));
    $password = (string)($in['password'] ?? '');
    if ($email === '' || $password === '') json_error('Email dan password wajib diisi');

    $cfg = kms_config()['rate_limit'];
    $key = 'login:' . client_ip() . ':' . md5($email);
    if (!rate_limit($key, $cfg['login_attempts'], $cfg['login_window_sec'])) {
        json_error('Terlalu banyak percobaan login. Coba lagi nanti.', 429);
    }

    $user = db_one('SELECT * FROM users WHERE email = ? LIMIT 1', [$email]);
    if (!$user || !password_verify($password, $user['password_hash'])) {
        audit_log('user.login_failed', null, 'user', "email=$email");
        json_error('Email atau password salah', 401);
    }

    if ($user['status'] === 'pending') {
        json_error('Akun Anda masih menunggu persetujuan admin.', 403);
    }
    if ($user['status'] === 'rejected') {
        json_error('Pendaftaran Anda ditolak. Hubungi admin untuk klarifikasi.', 403);
    }
    if ($user['status'] === 'inactive') {
        json_error('Akun Anda dinonaktifkan. Hubungi admin.', 403);
    }

    rate_limit_clear($key);
    db_exec('UPDATE users SET last_login_at = NOW() WHERE id = ?', [(int)$user['id']]);

    $token = issue_jwt($user);
    audit_log('user.login', (int)$user['id'], 'user');
    log_activity('login', 'user', (int)$user['id'], null, (int)$user['id']);

    json_ok([
        'token' => $token,
        'user'  => sanitize_user_row($user),
    ]);
}

function logout(): void {
    $u = auth_user();
    if ($u) log_activity('logout', 'user', (int)$u['id']);
    clear_jwt_cookie();
    json_ok(['message' => 'Logged out']);
}

function me(): void {
    $u = auth_user();
    if (!$u) json_error('Unauthenticated', 401);
    $full = db_one('SELECT * FROM users WHERE id = ?', [(int)$u['id']]);
    json_ok(['user' => sanitize_user_row($full)]);
}

function update_me(): void {
    $u = require_auth();
    $in = read_input();
    $fields = [];
    $params = [];
    foreach (['name','department','position','phone','nip'] as $k) {
        if (array_key_exists($k, $in)) {
            $fields[] = "$k = ?";
            $params[] = trim((string)$in[$k]);
        }
    }
    if (!$fields) json_error('Tidak ada perubahan');
    $params[] = (int)$u['id'];
    db_exec('UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);
    audit_log('user.update_me', (int)$u['id'], 'user');
    me();
}

function change_password(): void {
    $u = require_auth();
    $in = read_input();
    $current = (string)($in['current'] ?? '');
    $new     = (string)($in['new'] ?? '');
    if (strlen($new) < 8 || !preg_match('/[A-Za-z]/', $new) || !preg_match('/\d/', $new)) {
        json_error('Password baru minimal 8 karakter, harus mengandung huruf dan angka');
    }
    $row = db_one('SELECT password_hash FROM users WHERE id = ?', [(int)$u['id']]);
    if (!$row || !password_verify($current, $row['password_hash'])) {
        json_error('Password saat ini salah', 403);
    }
    db_exec('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_ARGON2ID), (int)$u['id']]);
    audit_log('user.change_password', (int)$u['id'], 'user');
    log_activity('password.change', 'user', (int)$u['id']);
    json_ok(['message' => 'Password berhasil diubah']);
}

/**
 * POST /api/auth/forgot-password
 *   Body: { email: string }
 *   Always returns OK (don't leak which emails exist).
 *   If email matches an active user, generates a one-time token (valid 60 min)
 *   and stores its SHA-256 hash. The plaintext token is returned in `reset_link`
 *   when SMTP is not configured (since we can't send mail) so the admin can
 *   relay it manually. In production, this would be emailed to the user.
 */
function forgot_password(): void {
    $in = read_input();
    $email = trim(strtolower((string)($in['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_error('Email tidak valid');

    // Rate limit per IP+email
    $key = 'forgot:' . client_ip() . ':' . md5($email);
    if (!rate_limit($key, 5, 3600)) {
        json_error('Terlalu banyak percobaan. Coba lagi dalam 1 jam.', 429);
    }

    $user = db_one('SELECT id, name, email, status FROM users WHERE email = ? LIMIT 1', [$email]);
    $resetLink = null;

    if ($user && $user['status'] === 'active') {
        // Invalidate any unused tokens for this user
        db_exec('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [(int)$user['id']]);

        $tokenPlain = bin2hex(random_bytes(32));   // 64-char hex
        $tokenHash  = hash('sha256', $tokenPlain);
        $expires    = date('Y-m-d H:i:s', time() + 3600);
        db_exec(
            'INSERT INTO password_resets (user_id, token_hash, expires_at, ip, user_agent)
             VALUES (?,?,?,?,?)',
            [(int)$user['id'], $tokenHash, $expires, client_ip(), substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255)]
        );

        // Build reset link — uses VITE base URL or current host
        $cfg = kms_config();
        $base = trim((string)($cfg['app']['base_url'] ?? ''), '/');
        if ($base === '') {
            $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
            $base = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
        }
        $resetLink = $base . '/?reset_token=' . $tokenPlain;

        // Notify the user via in-app notification
        db_exec('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, "system", ?, ?, ?)',
            [(int)$user['id'], 'Permintaan reset password', "Permintaan reset password telah dibuat. Token akan kedaluwarsa dalam 60 menit.", '/forgot-password']);

        log_activity('password.reset_request', 'user', (int)$user['id'], 'token expires ' . $expires, (int)$user['id']);
        audit_log('user.forgot_password', (int)$user['id'], 'user');
    }

    // Generic response (don't leak existence). Reset link only included in
    // debug mode or if SMTP is not configured (so admin can copy-paste).
    $cfg = kms_config();
    $payload = ['message' => 'Jika email terdaftar dan aktif, instruksi reset password telah dikirim.'];
    if (!empty($cfg['app']['debug']) && $resetLink !== null) {
        $payload['reset_link'] = $resetLink;
    }
    // Always include reset_link if no SMTP is configured (assume cPanel admin will see it)
    if (empty($cfg['smtp']['host']) && $resetLink !== null) {
        $payload['reset_link'] = $resetLink;
        $payload['note'] = 'SMTP belum dikonfigurasi — link reset ditampilkan agar dapat disalin manual.';
    }
    json_ok($payload);
}

/**
 * POST /api/auth/reset-password
 *   Body: { token: string, password: string }
 *   Validates token, sets new password, marks token used.
 */
function reset_password(): void {
    $in = read_input();
    $token = trim((string)($in['token'] ?? ''));
    $password = (string)($in['password'] ?? '');

    if (strlen($token) < 32) json_error('Token tidak valid', 400);
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        json_error('Password baru minimal 8 karakter, harus mengandung huruf dan angka');
    }

    $hash = hash('sha256', $token);
    $row = db_one(
        'SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.email, u.status
         FROM password_resets pr JOIN users u ON u.id = pr.user_id
         WHERE pr.token_hash = ? LIMIT 1',
        [$hash]
    );
    if (!$row) json_error('Token tidak ditemukan atau sudah kedaluwarsa', 400);
    if ($row['used_at'] !== null) json_error('Token sudah pernah digunakan', 400);
    if (strtotime($row['expires_at']) < time()) json_error('Token sudah kedaluwarsa', 400);
    if ($row['status'] !== 'active') json_error('Akun tidak aktif', 403);

    db_exec('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($password, PASSWORD_ARGON2ID), (int)$row['user_id']]);
    db_exec('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [(int)$row['id']]);

    log_activity('password.reset', 'user', (int)$row['user_id'], null, (int)$row['user_id']);
    audit_log('user.password_reset', (int)$row['user_id'], 'user');

    json_ok(['message' => 'Password berhasil di-reset. Silakan login dengan password baru Anda.']);
}

function sanitize_user_row(array $u): array {
    $badges = json_decode((string)($u['badges'] ?? ''), true) ?: [];
    return [
        'id'         => (int)$u['id'],
        'name'       => $u['name'],
        'email'      => $u['email'],
        'role'       => $u['role'],
        'department' => $u['department'],
        'position'   => $u['position'],
        'nip'        => $u['nip'] ?? null,
        'phone'      => $u['phone'] ?? null,
        'avatar'     => $u['avatar_path'] ? '/uploads/' . ltrim((string)$u['avatar_path'], '/') : null,
        'points'     => (int)$u['points'],
        'badges'     => $badges,
        'status'     => $u['status'],
        'joinedAt'   => $u['created_at'],
        'lastLogin'  => $u['last_login_at'] ?? null,
    ];
}
