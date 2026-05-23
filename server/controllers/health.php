<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';

function health_check(): void {
    $dbOk = false;
    try {
        kms_db()->query('SELECT 1');
        $dbOk = true;
    } catch (Throwable $e) { /* ignore */ }
    json_ok([
        'ok'   => $dbOk,
        'time' => date('c'),
        'php'  => PHP_VERSION,
        'db'   => $dbOk,
    ]);
}
