<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/db.php';

/**
 * JWT (HS256) — minimal implementation, no external deps.
 */
function jwt_encode(array $payload): string {
    $cfg = kms_config();
    $header = ['typ' => 'JWT', 'alg' => 'HS256'];
    $h = b64url(json_encode($header, JSON_UNESCAPED_SLASHES));
    $p = b64url(json_encode($payload, JSON_UNESCAPED_SLASHES));
    $sig = hash_hmac('sha256', "$h.$p", $cfg['jwt_secret'], true);
    return "$h.$p." . b64url($sig);
}

function jwt_decode(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$h, $p, $s] = $parts;
    $cfg = kms_config();
    $expected = b64url(hash_hmac('sha256', "$h.$p", $cfg['jwt_secret'], true));
    if (!hash_equals($expected, $s)) return null;
    $payload = json_decode(b64url_decode($p), true);
    if (!is_array($payload)) return null;
    if (isset($payload['exp']) && time() > (int)$payload['exp']) return null;
    return $payload;
}

function b64url(string $bin): string {
    return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
}
function b64url_decode(string $s): string {
    $pad = strlen($s) % 4;
    if ($pad) $s .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($s, '-_', '+/')) ?: '';
}

/** Extract bearer token from Authorization header or cookie */
function auth_token(): ?string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$h && function_exists('getallheaders')) {
        $all = getallheaders();
        foreach ($all as $k => $v) {
            if (strcasecmp($k, 'Authorization') === 0) { $h = $v; break; }
        }
    }
    if ($h && stripos($h, 'Bearer ') === 0) {
        return trim(substr($h, 7));
    }
    return $_COOKIE['kms_token'] ?? null;
}

/** Returns ['id'=>..., 'role'=>..., ...] of authed user or null. */
function auth_user(): ?array {
    static $user = null;
    if ($user !== null) return $user ?: null;
    $tok = auth_token();
    if (!$tok) { $user = false; return null; }
    $payload = jwt_decode($tok);
    if (!$payload || empty($payload['uid'])) { $user = false; return null; }
    $row = db_one('SELECT id, name, email, role, department, position, points, status, avatar_path FROM users WHERE id = ? LIMIT 1', [(int)$payload['uid']]);
    if (!$row || $row['status'] !== 'active') { $user = false; return null; }
    $user = $row;
    return $row;
}

function require_auth(): array {
    $u = auth_user();
    if (!$u) json_error('Unauthenticated', 401);
    return $u;
}

function require_role(string $minRole): array {
    $u = require_auth();
    if (!role_at_least($u['role'], $minRole)) {
        json_error('Forbidden — insufficient role', 403);
    }
    return $u;
}

/** Issue JWT for a user row and return token + payload (token also set as cookie). */
function issue_jwt(array $user): string {
    $cfg = kms_config();
    $now = time();
    $payload = [
        'uid'   => (int)$user['id'],
        'role'  => $user['role'],
        'iat'   => $now,
        'exp'   => $now + (int)$cfg['jwt_ttl_sec'],
        'jti'   => bin2hex(random_bytes(8)),
    ];
    $tok = jwt_encode($payload);
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    setcookie('kms_token', $tok, [
        'expires'  => $payload['exp'],
        'path'     => '/',
        'secure'   => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    return $tok;
}

function clear_jwt_cookie(): void {
    setcookie('kms_token', '', [
        'expires' => time() - 3600,
        'path'    => '/',
        'httponly'=> true,
        'samesite'=> 'Lax',
    ]);
}

/** Rate-limit helper using rate_limit table. */
function rate_limit(string $key, int $maxAttempts, int $windowSec): bool {
    $now = date('Y-m-d H:i:s');
    $row = db_one('SELECT attempts, first_at FROM rate_limit WHERE rl_key = ? LIMIT 1', [$key]);
    if (!$row) {
        db_exec('INSERT INTO rate_limit (rl_key, attempts, first_at, last_at) VALUES (?, 1, ?, ?)', [$key, $now, $now]);
        return true;
    }
    $first = strtotime($row['first_at']);
    if (time() - $first > $windowSec) {
        // window passed → reset
        db_exec('UPDATE rate_limit SET attempts = 1, first_at = ?, last_at = ? WHERE rl_key = ?', [$now, $now, $key]);
        return true;
    }
    if ((int)$row['attempts'] >= $maxAttempts) {
        return false;
    }
    db_exec('UPDATE rate_limit SET attempts = attempts + 1, last_at = ? WHERE rl_key = ?', [$now, $key]);
    return true;
}

/** Reset rate-limit counter on success */
function rate_limit_clear(string $key): void {
    db_exec('DELETE FROM rate_limit WHERE rl_key = ?', [$key]);
}

/** Append entry to audit log. Non-fatal on error. */
function audit_log(string $action, ?int $entityId = null, ?string $entityType = null, ?string $detail = null): void {
    try {
        $u = auth_user();
        db_exec(
            'INSERT INTO audit_log (actor_id, action, entity_type, entity_id, ip, detail) VALUES (?,?,?,?,?,?)',
            [$u['id'] ?? null, $action, $entityType, $entityId, client_ip(), $detail]
        );
    } catch (Throwable $e) { /* ignore */ }
}
