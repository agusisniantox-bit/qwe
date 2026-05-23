<?php
declare(strict_types=1);

function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): void {
    json_response(['ok' => false, 'error' => $message] + $extra, $status);
}

function json_ok($data = null, int $status = 200): void {
    if (is_array($data)) {
        json_response(['ok' => true] + $data, $status);
    } else {
        json_response(['ok' => true, 'data' => $data], $status);
    }
}

/** Read JSON body or form-encoded body into associative array. */
function read_input(): array {
    $ct = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($ct, 'application/json') !== false) {
        $raw = file_get_contents('php://input') ?: '';
        if ($raw === '') return [];
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }
    return $_POST;
}

function client_ip(): string {
    $candidates = ['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP', 'REMOTE_ADDR'];
    foreach ($candidates as $k) {
        if (!empty($_SERVER[$k])) {
            $val = $_SERVER[$k];
            // X-Forwarded-For may contain comma-separated list
            if (strpos($val, ',') !== false) {
                $val = trim(explode(',', $val)[0]);
            }
            if (filter_var($val, FILTER_VALIDATE_IP)) return $val;
        }
    }
    return '0.0.0.0';
}

/** Strip dangerous HTML, allow only a safe subset (text formatting + links). */
function sanitize_html(string $html): string {
    // Defense: encode everything first, decode only allowed tags later.
    // Simpler safer approach: keep plain text only (frontend renders newlines).
    // Many forum platforms strip HTML and rely on markdown-like rendering.
    $clean = strip_tags($html);
    // normalize newlines
    $clean = str_replace(["\r\n", "\r"], "\n", $clean);
    return trim($clean);
}

function esc(string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** Generate a cryptographically random hex token */
function random_token(int $bytes = 32): string {
    return bin2hex(random_bytes($bytes));
}

/** Check role hierarchy */
function role_at_least(string $userRole, string $required): bool {
    $hierarchy = ['guest','pegawai','widyaiswara','reviewer','pimpinan','admin','super_admin'];
    $u = array_search($userRole, $hierarchy, true);
    $r = array_search($required, $hierarchy, true);
    if ($u === false || $r === false) return false;
    return $u >= $r;
}

function send_cors_headers(): void {
    $cfg = kms_config();
    $origins = $cfg['app']['allow_origins'] ?? [];
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin && in_array($origin, $origins, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token, X-Requested-With');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}
