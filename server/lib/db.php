<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

function kms_db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    $c = kms_config()['db'];
    $dsn = "mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset={$c['charset']}";
    $pdo = new PDO($dsn, $c['user'], $c['pass'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    return $pdo;
}

/** Convenience: fetch one row or null */
function db_one(string $sql, array $params = []): ?array {
    $st = kms_db()->prepare($sql);
    $st->execute($params);
    $row = $st->fetch();
    return $row === false ? null : $row;
}

/** Convenience: fetch all rows */
function db_all(string $sql, array $params = []): array {
    $st = kms_db()->prepare($sql);
    $st->execute($params);
    return $st->fetchAll();
}

/** Convenience: execute (insert/update/delete), return affected rows */
function db_exec(string $sql, array $params = []): int {
    $st = kms_db()->prepare($sql);
    $st->execute($params);
    return $st->rowCount();
}

/** Last inserted id (returns int) */
function db_last_id(): int {
    return (int) kms_db()->lastInsertId();
}
