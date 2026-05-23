<?php
declare(strict_types=1);

/**
 * KMS BPSDMD SULUT — REST API Entry Point
 *
 * All routes are dispatched from here. `.htaccess` rewrites every request
 * to this file so we don't need per-file routing.
 */

require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/response.php';
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/auth.php';

// In debug mode show errors; production hides them
$cfg = kms_config();
$debug = !empty($cfg['app']['debug']);
ini_set('display_errors', $debug ? '1' : '0');
error_reporting(E_ALL);

set_exception_handler(function (Throwable $e) use ($debug) {
    error_log('[KMS] Uncaught: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    if (function_exists('http_response_code')) http_response_code(500);
    $payload = ['ok' => false, 'error' => 'Internal Server Error'];
    if ($debug) $payload['debug'] = $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
    header('Content-Type: application/json');
    echo json_encode($payload);
    exit;
});

send_cors_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri    = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

/**
 * Strip the API base path so route patterns can stay simple ("/forum/posts").
 *
 * We support three layouts and pick whichever matches the request:
 *   1. Explicit override in config['app']['api_path']        (legacy)
 *   2. Directory of this script           (e.g. /kms/api/)   ← cPanel subdir
 *   3. Conventional /api prefix           (root install)
 *
 * Auto-detection (#2) makes the app movable to any folder under public_html
 * without code changes.
 */
$candidates = [];
$cfgBase = isset($cfg['app']['api_path']) ? trim((string)$cfg['app']['api_path'], '/') : '';
if ($cfgBase !== '') $candidates[] = '/' . $cfgBase;
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
if ($scriptDir !== '' && $scriptDir !== '/') $candidates[] = $scriptDir;
$candidates[] = '/api';

$path = '/' . trim($uri, '/');
foreach ($candidates as $apiBase) {
    if ($apiBase === '' || $apiBase === '/') continue;
    if (strpos($uri, $apiBase) === 0) {
        $path = '/' . trim(substr($uri, strlen($apiBase)), '/');
        break;
    }
}
if ($path === '') $path = '/';

// Tiny router. Routes are tried in order; the first matched dispatches.
$routes = [
    // health
    ['GET',    '#^/health$#',                                  __DIR__ . '/controllers/health.php',       'health_check'],
    ['GET',    '#^/csrf$#',                                    __DIR__ . '/controllers/auth.php',         'csrf_token'],

    // auth
    ['POST',   '#^/auth/register$#',                           __DIR__ . '/controllers/auth.php',         'register'],
    ['POST',   '#^/auth/login$#',                              __DIR__ . '/controllers/auth.php',         'login'],
    ['POST',   '#^/auth/logout$#',                             __DIR__ . '/controllers/auth.php',         'logout'],
    ['GET',    '#^/auth/me$#',                                 __DIR__ . '/controllers/auth.php',         'me'],
    ['PATCH',  '#^/auth/me$#',                                 __DIR__ . '/controllers/auth.php',         'update_me'],
    ['POST',   '#^/auth/change-password$#',                    __DIR__ . '/controllers/auth.php',         'change_password'],
    ['POST',   '#^/auth/forgot-password$#',                    __DIR__ . '/controllers/auth.php',         'forgot_password'],
    ['POST',   '#^/auth/reset-password$#',                     __DIR__ . '/controllers/auth.php',         'reset_password'],

    // settings
    ['GET',    '#^/settings$#',                                __DIR__ . '/controllers/settings.php',     'get_settings'],
    ['PATCH',  '#^/settings$#',                                __DIR__ . '/controllers/settings.php',     'update_settings'],

    // activity logs
    ['GET',    '#^/activity$#',                                __DIR__ . '/controllers/activity.php',     'my_activity'],
    ['GET',    '#^/users/(\d+)/activity$#',                    __DIR__ . '/controllers/activity.php',     'user_activity'],

    // users (admin)
    ['GET',    '#^/users$#',                                   __DIR__ . '/controllers/users.php',        'list_users'],
    ['POST',   '#^/users$#',                                   __DIR__ . '/controllers/users.php',        'create_user'],
    ['GET',    '#^/users/pending$#',                           __DIR__ . '/controllers/users.php',        'list_pending'],
    ['GET',    '#^/users/contributors$#',                      __DIR__ . '/controllers/users.php',        'top_contributors'],
    ['GET',    '#^/users/(\d+)$#',                             __DIR__ . '/controllers/users.php',        'get_user'],
    ['PATCH',  '#^/users/(\d+)$#',                             __DIR__ . '/controllers/users.php',        'update_user'],
    ['DELETE', '#^/users/(\d+)$#',                             __DIR__ . '/controllers/users.php',        'delete_user'],
    ['POST',   '#^/users/(\d+)/approve$#',                     __DIR__ . '/controllers/users.php',        'approve_user'],
    ['POST',   '#^/users/(\d+)/reject$#',                      __DIR__ . '/controllers/users.php',        'reject_user'],
    ['GET',    '#^/users/(\d+)/points$#',                      __DIR__ . '/controllers/users.php',        'user_points_log'],

    // knowledge
    ['GET',    '#^/knowledge$#',                               __DIR__ . '/controllers/knowledge.php',    'list_knowledge'],
    ['POST',   '#^/knowledge$#',                               __DIR__ . '/controllers/knowledge.php',    'create_knowledge'],
    ['GET',    '#^/knowledge/pending$#',                       __DIR__ . '/controllers/knowledge.php',    'list_pending_knowledge'],
    ['GET',    '#^/knowledge/(\d+)$#',                         __DIR__ . '/controllers/knowledge.php',    'get_knowledge'],
    ['PATCH',  '#^/knowledge/(\d+)$#',                         __DIR__ . '/controllers/knowledge.php',    'update_knowledge'],
    ['DELETE', '#^/knowledge/(\d+)$#',                         __DIR__ . '/controllers/knowledge.php',    'delete_knowledge'],
    ['POST',   '#^/knowledge/(\d+)/like$#',                    __DIR__ . '/controllers/knowledge.php',    'toggle_like'],
    ['POST',   '#^/knowledge/(\d+)/bookmark$#',                __DIR__ . '/controllers/knowledge.php',    'toggle_bookmark'],
    ['POST',   '#^/knowledge/(\d+)/favorite$#',                __DIR__ . '/controllers/knowledge.php',    'toggle_favorite'],
    ['POST',   '#^/knowledge/(\d+)/download$#',                __DIR__ . '/controllers/knowledge.php',    'register_download'],
    ['POST',   '#^/knowledge/(\d+)/rate$#',                    __DIR__ . '/controllers/knowledge.php',    'rate'],
    ['POST',   '#^/knowledge/(\d+)/publish$#',                 __DIR__ . '/controllers/knowledge.php',    'publish'],
    ['POST',   '#^/knowledge/(\d+)/reject$#',                  __DIR__ . '/controllers/knowledge.php',    'reject'],
    ['GET',    '#^/knowledge/(\d+)/comments$#',                __DIR__ . '/controllers/knowledge.php',    'list_knowledge_comments'],
    ['POST',   '#^/knowledge/(\d+)/comments$#',                __DIR__ . '/controllers/knowledge.php',    'create_knowledge_comment'],
    ['DELETE', '#^/knowledge/comments/(\d+)$#',                __DIR__ . '/controllers/knowledge.php',    'delete_knowledge_comment'],
    ['POST',   '#^/knowledge/comments/(\d+)/like$#',           __DIR__ . '/controllers/knowledge.php',    'toggle_knowledge_comment_like'],
    ['GET',    '#^/knowledge/(\d+)/revisions$#',               __DIR__ . '/controllers/knowledge.php',    'list_revisions'],

    // forum
    ['GET',    '#^/forum/posts$#',                             __DIR__ . '/controllers/forum.php',        'list_posts'],
    ['POST',   '#^/forum/posts$#',                             __DIR__ . '/controllers/forum.php',        'create_post'],
    ['GET',    '#^/forum/posts/(\d+)$#',                       __DIR__ . '/controllers/forum.php',        'get_post'],
    ['PATCH',  '#^/forum/posts/(\d+)$#',                       __DIR__ . '/controllers/forum.php',        'update_post'],
    ['DELETE', '#^/forum/posts/(\d+)$#',                       __DIR__ . '/controllers/forum.php',        'delete_post'],
    ['POST',   '#^/forum/posts/(\d+)/like$#',                  __DIR__ . '/controllers/forum.php',        'toggle_post_like'],
    ['GET',    '#^/forum/posts/(\d+)/comments$#',              __DIR__ . '/controllers/forum.php',        'list_comments'],
    ['POST',   '#^/forum/posts/(\d+)/comments$#',              __DIR__ . '/controllers/forum.php',        'create_comment'],
    ['PATCH',  '#^/forum/comments/(\d+)$#',                    __DIR__ . '/controllers/forum.php',        'update_comment'],
    ['DELETE', '#^/forum/comments/(\d+)$#',                    __DIR__ . '/controllers/forum.php',        'delete_comment'],
    ['POST',   '#^/forum/comments/(\d+)/like$#',               __DIR__ . '/controllers/forum.php',        'toggle_comment_like'],

    // notifications
    ['GET',    '#^/notifications$#',                           __DIR__ . '/controllers/notifications.php','list_notifications'],
    ['POST',   '#^/notifications/(\d+)/read$#',                __DIR__ . '/controllers/notifications.php','mark_read'],
    ['POST',   '#^/notifications/read-all$#',                  __DIR__ . '/controllers/notifications.php','mark_all_read'],

    // ai
    ['POST',   '#^/ai/chat$#',                                 __DIR__ . '/controllers/ai.php',           'ai_chat_endpoint'],
    ['GET',    '#^/ai/history$#',                              __DIR__ . '/controllers/ai.php',           'ai_history'],

    // analytics & dashboard
    ['GET',    '#^/dashboard/summary$#',                       __DIR__ . '/controllers/dashboard.php',    'summary'],
    ['GET',    '#^/dashboard/activity-feed$#',                 __DIR__ . '/controllers/dashboard.php',    'activity_feed'],
    ['GET',    '#^/analytics$#',                               __DIR__ . '/controllers/dashboard.php',    'analytics'],

    // categories
    ['GET',    '#^/categories$#',                              __DIR__ . '/controllers/categories.php',   'list_categories'],
];

foreach ($routes as [$m, $re, $file, $fn]) {
    if ($m !== $method) continue;
    if (preg_match($re, $path, $args)) {
        require_once $file;
        if (!function_exists($fn)) {
            json_error("Handler $fn not defined", 500);
        }
        $callArgs = array_slice($args, 1);
        $fn(...$callArgs);
        exit;
    }
}

json_error("Endpoint not found: $method $path", 404);
