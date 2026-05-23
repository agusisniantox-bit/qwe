<?php
declare(strict_types=1);

require_once __DIR__ . '/compat.php';

/**
 * Load configuration. Falls back to config.example.php only when running
 * scripts during dev — production must provide config.php.
 */
function kms_config(): array {
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $path = __DIR__ . '/../config.php';
    if (!file_exists($path)) {
        $path = __DIR__ . '/../config.example.php';
    }
    $cfg = require $path;
    if (!is_array($cfg)) {
        throw new RuntimeException('Invalid configuration file.');
    }
    return $cfg;
}
