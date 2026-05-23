<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';

function list_categories(): void {
    require_auth();
    $scope = (string)($_GET['scope'] ?? '');
    if ($scope) {
        $rows = db_all('SELECT id, name, scope, color FROM categories WHERE scope = ? ORDER BY name', [$scope]);
    } else {
        $rows = db_all('SELECT id, name, scope, color FROM categories ORDER BY scope, name');
    }
    json_ok(['categories' => $rows]);
}
