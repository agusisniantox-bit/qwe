<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';

function summary(): void {
    require_auth();
    $totalKnowledge = (int)(db_one('SELECT COUNT(*) AS c FROM knowledge_items WHERE status="published"')['c'] ?? 0);
    $totalUsers     = (int)(db_one('SELECT COUNT(*) AS c FROM users WHERE status="active"')['c'] ?? 0);
    $totalDownloads = (int)(db_one('SELECT COUNT(*) AS c FROM knowledge_downloads')['c'] ?? 0);
    $avgRating      = (float)(db_one('SELECT IFNULL(AVG(rating_sum / NULLIF(rating_count,0)), 0) AS r FROM knowledge_items WHERE rating_count > 0')['r'] ?? 0);

    // per-type counts for distribution chart
    $typeCounts = db_all("SELECT type, COUNT(*) AS c FROM knowledge_items WHERE status='published' GROUP BY type");
    $typeMap = [];
    foreach ($typeCounts as $r) $typeMap[$r['type']] = (int)$r['c'];

    // monthly activity (last 7 months)
    $monthly = db_all("
        SELECT DATE_FORMAT(d, '%b') AS m, DATE_FORMAT(d, '%Y-%m') AS ym FROM (
            SELECT CURDATE() - INTERVAL n MONTH AS d FROM (
                SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
                UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6
            ) months
        ) months_table ORDER BY ym ASC
    ");
    $activity = [];
    foreach ($monthly as $m) {
        $up = (int)(db_one("SELECT COUNT(*) AS c FROM knowledge_items WHERE DATE_FORMAT(created_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $dl = (int)(db_one("SELECT COUNT(*) AS c FROM knowledge_downloads WHERE DATE_FORMAT(created_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $vw = (int)(db_one("SELECT IFNULL(SUM(views),0) AS c FROM knowledge_items WHERE DATE_FORMAT(updated_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $activity[] = ['m' => $m['m'], 'upload' => $up, 'download' => $dl, 'views' => $vw];
    }

    // recent activity (last 10 events)
    $recent = db_all(
        "(SELECT 'upload' AS action, u.name AS user, k.title AS item, k.created_at AS ts FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id ORDER BY k.id DESC LIMIT 5)
         UNION ALL
         (SELECT 'comment' AS action, u.name AS user, p.title AS item, c.created_at AS ts FROM forum_comments c LEFT JOIN users u ON u.id = c.author_id LEFT JOIN forum_posts p ON p.id = c.post_id ORDER BY c.id DESC LIMIT 5)
         ORDER BY ts DESC LIMIT 10"
    );

    json_ok([
        'totals' => [
            'knowledge' => $totalKnowledge,
            'users'     => $totalUsers,
            'downloads' => $totalDownloads,
            'avgRating' => round($avgRating, 2),
        ],
        'typeCounts' => $typeMap,
        'activity'   => $activity,
        'recent'     => array_map(function($r){
            return [
                'user'   => $r['user'] ?? 'Sistem',
                'action' => $r['action'] === 'upload' ? 'mengunggah' : 'mengomentari',
                'item'   => $r['item'] ?? '',
                'time'   => $r['ts'],
            ];
        }, $recent),
    ]);
}

function activity_feed(): void {
    summary();
}

function analytics(): void {
    require_auth();
    // top dept by author count
    $byDept = db_all(
        "SELECT u.department AS name, COUNT(*) AS value FROM knowledge_items k LEFT JOIN users u ON u.id = k.author_id
         WHERE k.status='published' AND u.department IS NOT NULL AND u.department != ''
         GROUP BY u.department ORDER BY value DESC LIMIT 5"
    );
    // type distribution
    $byType = db_all("SELECT type, COUNT(*) AS c FROM knowledge_items WHERE status='published' GROUP BY type");

    // monthly
    $monthly = db_all("
        SELECT DATE_FORMAT(d, '%b') AS m, DATE_FORMAT(d, '%Y-%m') AS ym FROM (
            SELECT CURDATE() - INTERVAL n MONTH AS d FROM (
                SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
                UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6
            ) months
        ) mt ORDER BY ym ASC
    ");
    $monthlyAgg = [];
    foreach ($monthly as $m) {
        $k = (int)(db_one("SELECT COUNT(*) AS c FROM knowledge_items WHERE DATE_FORMAT(created_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $u = (int)(db_one("SELECT COUNT(*) AS c FROM users WHERE DATE_FORMAT(created_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $d = (int)(db_one("SELECT COUNT(*) AS c FROM knowledge_downloads WHERE DATE_FORMAT(created_at, '%Y-%m') = ?", [$m['ym']])['c'] ?? 0);
        $monthlyAgg[] = ['m' => $m['m'], 'knowledge' => $k, 'users' => $u, 'downloads' => $d];
    }

    json_ok([
        'department' => $byDept,
        'typeDist'   => $byType,
        'monthly'    => $monthlyAgg,
    ]);
}
