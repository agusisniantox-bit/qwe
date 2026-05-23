<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

/**
 * AI Knowledge Assistant. Searches across knowledge_items (title, description,
 * extracted_text) and optionally calls OpenAI if API key is configured.
 *
 * @return array ['response' => string, 'context_ids' => int[]]
 */
function ai_chat(string $question, ?int $userId = null): array {
    $q = trim($question);
    if ($q === '') {
        return ['response' => 'Silakan tuliskan pertanyaan Anda.', 'context_ids' => []];
    }

    $context = ai_search_knowledge($q, 5);

    $cfg = kms_config()['ai'];
    $apiKey = trim((string)($cfg['openai_api_key'] ?? ''));
    if ($apiKey !== '') {
        $resp = call_openai($apiKey, $cfg['openai_model'] ?? 'gpt-4o-mini', $cfg['system_prompt'] ?? '', $q, $context);
        if ($resp !== null) {
            return ['response' => $resp, 'context_ids' => array_map(fn($c) => (int)$c['id'], $context)];
        }
    }

    // Fallback: deterministic answer composed from search results + system explanation
    return ['response' => fallback_response($q, $context), 'context_ids' => array_map(fn($c) => (int)$c['id'], $context)];
}

/**
 * Search knowledge_items via FULLTEXT (with fallback to LIKE if FT yields none).
 */
function ai_search_knowledge(string $q, int $limit = 5): array {
    $rows = [];
    try {
        $rows = db_all(
            "SELECT id, title, description, type, category, tags, file_url, extracted_text,
                    MATCH(title, description, extracted_text) AGAINST(? IN NATURAL LANGUAGE MODE) AS score
             FROM knowledge_items
             WHERE status = 'published'
               AND MATCH(title, description, extracted_text) AGAINST(? IN NATURAL LANGUAGE MODE)
             ORDER BY score DESC
             LIMIT $limit",
            [$q, $q]
        );
    } catch (Throwable $e) {
        // ignore (table might not have FULLTEXT yet in some DBs)
    }
    if (!$rows) {
        $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $q) . '%';
        $rows = db_all(
            "SELECT id, title, description, type, category, tags, file_url, extracted_text
             FROM knowledge_items
             WHERE status = 'published'
               AND (title LIKE ? OR description LIKE ? OR tags LIKE ?)
             ORDER BY views DESC, likes DESC
             LIMIT $limit",
            [$like, $like, $like]
        );
    }
    return $rows;
}

function fallback_response(string $q, array $context): string {
    $ql = mb_strtolower($q);

    $intro = "Halo! Saya AI Knowledge Assistant KMS BPSDMD SULUT. Berikut yang saya temukan untuk pertanyaan Anda:";
    $tips  = "\n\nFitur yang bisa Anda manfaatkan:\n• 📚 Knowledge Repository — modul, SOP, video, best practice, inovasi, artikel, FAQ, template, presentasi\n• 💬 Forum & Kolaborasi — diskusi realtime dengan reply ke komentar tertentu\n• 🎓 Sistem Poin — dapatkan poin dari upload, publikasi, dan kontribusi forum\n• 📈 Analytics — pantau performa knowledge dan engagement\n• 👥 Manajemen User — registrasi memerlukan persetujuan admin";

    if ($context) {
        $lines = [];
        foreach ($context as $i => $c) {
            $tags = '';
            $decoded = json_decode((string)($c['tags'] ?? ''), true);
            if (is_array($decoded) && $decoded) $tags = ' · #' . implode(' #', array_slice($decoded, 0, 3));
            $snippet = mb_substr(trim((string)($c['extracted_text'] ?? $c['description'] ?? '')), 0, 240);
            $lines[] = sprintf("%d. **%s** (%s%s)\n   %s",
                $i+1, $c['title'], $c['category'] ?? $c['type'], $tags, $snippet);
        }
        return $intro . "\n\n" . implode("\n\n", $lines) . $tips;
    }

    // No context. Try to give topical help.
    if (str_contains($ql, 'registr') || str_contains($ql, 'daftar') || str_contains($ql, 'akun')) {
        return "Untuk mendaftar akun KMS BPSDMD SULUT, gunakan tombol \"Daftar\" di halaman login. Akun Anda akan masuk antrian persetujuan admin sebelum bisa digunakan. Setelah disetujui, Anda otomatis mendapat 50 poin awal." . $tips;
    }
    if (str_contains($ql, 'poin') || str_contains($ql, 'point')) {
        return "Sistem poin KMS:\n• Upload knowledge: +5\n• Knowledge dipublikasikan: +20\n• Diunduh user lain: +1 per unduhan\n• Dapat rating ≥4: +3\n• Post forum: +3\n• Komentar/balasan: +1\n• Komentar di-like: +1\nSeluruh aktivitas tercatat di riwayat poin Anda." . $tips;
    }
    if (str_contains($ql, 'video')) {
        return "Knowledge tipe Video dapat berupa: (a) URL eksternal (YouTube, Vimeo, MP4 direct), atau (b) file upload MP4/WebM/MOV (max 200MB). Pilih mode yang sesuai saat upload knowledge." . $tips;
    }
    return "Maaf, saya belum menemukan knowledge yang relevan. Coba kata kunci lain atau ajukan pertanyaan di Forum & Kolaborasi agar dijawab kolega Anda." . $tips;
}

function call_openai(string $apiKey, string $model, string $systemPrompt, string $question, array $context): ?string {
    $ctxText = '';
    foreach ($context as $c) {
        $snippet = mb_substr((string)($c['extracted_text'] ?? $c['description'] ?? ''), 0, 800);
        $ctxText .= "## {$c['title']} (id={$c['id']}, jenis={$c['type']})\n" . $snippet . "\n\n";
    }
    $messages = [
        ['role' => 'system', 'content' => $systemPrompt],
        ['role' => 'system', 'content' => "Konteks dari Knowledge Repository (gunakan untuk menjawab; sebut judul knowledge yang relevan):\n\n" . ($ctxText ?: '(tidak ada hasil relevan)')],
        ['role' => 'user',   'content' => $question],
    ];
    $body = json_encode([
        'model'       => $model,
        'messages'    => $messages,
        'temperature' => 0.4,
        'max_tokens'  => 600,
    ], JSON_UNESCAPED_UNICODE);

    $ch = curl_init('https://api.openai.com/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
        ],
        CURLOPT_TIMEOUT        => 25,
    ]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code < 200 || $code >= 300 || !$resp) return null;
    $j = json_decode((string)$resp, true);
    return $j['choices'][0]['message']['content'] ?? null;
}
