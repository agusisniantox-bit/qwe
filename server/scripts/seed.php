<?php
declare(strict_types=1);

/**
 * Seed the database: creates super_admin user (and a few sample categories
 * already in schema.sql). Run from CLI:
 *
 *   php server/scripts/seed.php
 *
 * Or via cPanel "Cron Jobs" once after import.
 */

require_once __DIR__ . '/../lib/config.php';
require_once __DIR__ . '/../lib/db.php';

$cfg = kms_config();
$pdo = kms_db();

$seed = $cfg['seed_admin'];
$existing = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
$existing->execute([$seed['email']]);
if ($existing->fetch()) {
    fwrite(STDOUT, "[seed] Admin already exists: {$seed['email']}\n");
    exit(0);
}

$hash = password_hash($seed['password'], PASSWORD_ARGON2ID);
$ins = $pdo->prepare(
    'INSERT INTO users (name, email, password_hash, role, department, position, status, approved_at)
     VALUES (?,?,?,?,?,?, "active", NOW())'
);
$ins->execute([$seed['name'], $seed['email'], $hash, $seed['role'], 'BPSDMD Sulut', 'Administrator']);
fwrite(STDOUT, "[seed] Admin created: {$seed['email']} (password from config: {$seed['password']})\n");
fwrite(STDOUT, "[seed] PLEASE login dan ubah password segera.\n");
