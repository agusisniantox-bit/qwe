<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

/**
 * Award (or deduct) points for a user and write the audit row.
 * Pass positive integers for award; negatives are allowed.
 */
function award_points(int $userId, int $points, string $reason, ?string $refType = null, ?int $refId = null): void {
    if ($points === 0) return;
    $pdo = kms_db();
    $pdo->beginTransaction();
    try {
        db_exec('INSERT INTO points_log (user_id, points, reason, ref_type, ref_id) VALUES (?,?,?,?,?)',
            [$userId, $points, $reason, $refType, $refId]);
        db_exec('UPDATE users SET points = GREATEST(0, points + ?) WHERE id = ?', [$points, $userId]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

function points_for(string $key): int {
    $cfg = kms_config()['points'];
    return (int)($cfg[$key] ?? 0);
}
