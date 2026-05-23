<?php
declare(strict_types=1);

require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/ai.php';

function ai_chat_endpoint(): void {
    $u = require_auth();
    $in = read_input();
    $message = trim((string)($in['message'] ?? ''));
    if ($message === '') json_error('Pertanyaan kosong');
    if (mb_strlen($message) > 4000) json_error('Pertanyaan terlalu panjang');

    $out = ai_chat($message, (int)$u['id']);

    db_exec('INSERT INTO ai_chat_log (user_id, message, response, context_ids) VALUES (?,?,?,?)',
        [(int)$u['id'], $message, $out['response'], json_encode($out['context_ids'])]);

    json_ok([
        'response'    => $out['response'],
        'contextIds'  => $out['context_ids'],
    ]);
}

function ai_history(): void {
    $u = require_auth();
    $rows = db_all('SELECT id, message, response, context_ids, created_at FROM ai_chat_log WHERE user_id = ? ORDER BY id DESC LIMIT 50', [(int)$u['id']]);
    json_ok(['history' => array_map(function($r){
        return [
            'id'         => (int)$r['id'],
            'message'    => $r['message'],
            'response'   => $r['response'],
            'contextIds' => json_decode((string)$r['context_ids'], true) ?: [],
            'createdAt'  => $r['created_at'],
        ];
    }, $rows)]);
}
