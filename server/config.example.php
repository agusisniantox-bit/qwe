<?php
/**
 * KMS BPSDMD SULUT — Backend Configuration
 *
 * Copy this file to `config.php` and edit the values for your environment.
 * `config.php` is NOT committed to git for security.
 */

return [
    // ─── Database (MySQL/MariaDB) ────────────────────────────────────────────
    // di cPanel, biasanya format DB name & user: cpaneluser_kmsdb / cpaneluser_kmsuser
    'db' => [
        'host'    => '127.0.0.1',
        'port'    => 3306,
        'name'    => 'kms_bpsdmd',
        'user'    => 'kms_user',
        'pass'    => 'CHANGE_ME',
        'charset' => 'utf8mb4',
    ],

    // ─── JWT Secret (HMAC-SHA256) ────────────────────────────────────────────
    // GANTI dengan string random panjang (>= 64 karakter).
    // Bisa generate via: php -r "echo bin2hex(random_bytes(48));"
    'jwt_secret'   => 'CHANGE_ME_TO_LONG_RANDOM_STRING_AT_LEAST_64_CHARS_____________',
    'jwt_ttl_sec'  => 86400 * 7,  // 7 hari

    // ─── App ────────────────────────────────────────────────────────────────
    'app' => [
        'name'      => 'KMS BPSDMD SULUT',
        'base_url'  => '',                          // e.g. https://kms.bpsdmd-sulut.go.id (kosongkan jika same-origin)
        'api_path'  => '/api',
        'allow_origins' => [],                      // e.g. ['https://example.com']; kosong = same-origin only
        'debug'     => false,                       // jangan aktifkan di production
    ],

    // ─── Uploads ────────────────────────────────────────────────────────────
    'uploads' => [
        // path absolut ke folder uploads. Default: ../uploads relatif terhadap folder api/
        // di cPanel jika api ada di public_html/api dan uploads di public_html/uploads, default OK.
        'dir' => __DIR__ . '/../uploads',
        'public_url' => '/uploads',                 // URL public ke folder uploads
        'max_size_mb' => 200,                       // max per file
        // Allowed by knowledge type
        'allowed_mime' => [
            'modul'         => ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','text/plain'],
            'sop'           => ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'],
            'video'         => ['video/mp4','video/webm','video/quicktime'],
            'best_practice' => ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
            'inovasi'       => ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg'],
            'artikel'       => ['application/pdf','text/plain'],
            'faq'           => ['application/pdf','text/plain'],
            'template'      => ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
            'presentasi'    => ['application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/pdf'],
        ],
        'allowed_ext' => [
            'modul'         => ['pdf','docx','doc','txt'],
            'sop'           => ['pdf','docx','doc'],
            'video'         => ['mp4','webm','mov'],
            'best_practice' => ['pdf','docx'],
            'inovasi'       => ['pdf','docx','png','jpg','jpeg'],
            'artikel'       => ['pdf','txt'],
            'faq'           => ['pdf','txt'],
            'template'      => ['pdf','docx','xls','xlsx'],
            'presentasi'    => ['ppt','pptx','pdf'],
        ],
    ],

    // ─── Points System ──────────────────────────────────────────────────────
    'points' => [
        'register_approved' => 50,
        'upload_knowledge'  => 5,
        'knowledge_published' => 20,
        'download_received' => 1,
        'rating_received'   => 3,
        'forum_post'        => 3,
        'forum_comment'     => 1,
        'comment_liked'     => 1,
    ],

    // ─── Rate Limiting ──────────────────────────────────────────────────────
    'rate_limit' => [
        'login_attempts'    => 5,
        'login_window_sec'  => 300,
        'register_per_ip'   => 5,
        'register_window_sec' => 3600,
    ],

    // ─── AI Knowledge Assistant ─────────────────────────────────────────────
    // Optional: set ke OpenAI API key untuk respons cerdas (gpt-4o-mini default).
    // Jika kosong, asisten pakai keyword + ringkasan dari konten knowledge yang
    // sudah diindeks (extracted_text).
    'ai' => [
        'openai_api_key' => '',
        'openai_model'   => 'gpt-4o-mini',
        'system_prompt'  => 'Anda adalah AI Knowledge Assistant resmi KMS BPSDMD Sulawesi Utara. Tugas Anda: (1) menjawab pertanyaan ASN tentang knowledge yang ada di sistem (modul pelatihan, SOP, video, best practice, inovasi daerah, artikel, FAQ, template, presentasi), (2) menjelaskan fitur sistem (Dashboard, Knowledge Repository, Forum & Kolaborasi, Analytics, Manajemen User, sistem poin, registrasi yang harus di-approve admin, upload knowledge baik file atau URL untuk video), (3) merangkum konten dari dokumen yang sudah diupload. Selalu jawab dalam Bahasa Indonesia yang formal namun ramah. Jika informasi tidak tersedia di knowledge base, beritahukan jujur dan sarankan untuk mengajukan ke forum.',
    ],

    // ─── First admin (digunakan oleh scripts/seed.php) ──────────────────────
    'seed_admin' => [
        'name'     => 'Administrator',
        'email'    => 'admin@bpsdmd.go.id',
        'password' => 'Admin#12345',   // GANTI saat seeding pertama
        'role'     => 'super_admin',
    ],
];
