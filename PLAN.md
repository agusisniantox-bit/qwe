# Rencana Revisi KMS BPSDMD SULUT

## Tujuan
Mengubah aplikasi dari prototipe React murni (data dummy + localStorage) menjadi aplikasi full-stack yang dapat di-deploy ke cPanel hosting umum (PHP + MySQL).

## Stack Final (cPanel friendly)
- **Frontend**: React + Vite + Tailwind (mempertahankan UI yang ada)
- **Backend**: **PHP 8.1+** (REST API, JSON) — native di hampir semua cPanel hosting, tanpa perlu Passenger/Node
- **Database**: **MySQL / MariaDB** (default di cPanel)
- **Auth**: JWT (HMAC SHA-256) disimpan di httpOnly cookie + Authorization header
- **Realtime**: Long-polling tiap 3 detik (cPanel umumnya tidak support WebSocket; pendekatan polling stabil & ringan)
- **File Storage**: folder `uploads/` di luar webroot logic (dengan `.htaccess` yang memblok eksekusi PHP)

## Struktur Hasil Build (untuk diupload ke `public_html/` cPanel)
```
public_html/
├── index.html               ← Frontend (hasil `npm run build`)
├── assets/*                 ← JS/CSS chunks
├── .htaccess                ← SPA routing fallback
├── api/                     ← Backend PHP (REST)
│   ├── index.php            ← Router
│   ├── .htaccess            ← Pretty URL → index.php
│   ├── config.php           ← Konfigurasi DB (edit setelah upload)
│   ├── lib/                 ← Auth, DB, helpers
│   ├── controllers/         ← auth, users, knowledge, forum, ai, points, files, notif
│   └── schema.sql           ← Skema database (import via phpMyAdmin)
└── uploads/
    ├── knowledge/
    ├── avatars/
    ├── thumbnails/
    └── .htaccess            ← Block PHP execution & direct access ilegal
```

## Daftar Perubahan

### 1. Backend baru (PHP REST API)
- `POST /api/auth/register` — registrasi (default `status='pending'`, perlu approval admin)
- `POST /api/auth/login` — login (cek status `active`)
- `POST /api/auth/logout`
- `GET  /api/auth/me`
- `GET  /api/users` (admin) + `?status=pending` untuk antrian approval
- `POST /api/users/:id/approve` & `POST /api/users/:id/reject`
- `PATCH /api/users/:id` (edit role/status)
- `DELETE /api/users/:id`
- `GET/POST/PATCH/DELETE /api/knowledge`
- `POST /api/knowledge/:id/like`, `/bookmark`, `/favorite`, `/download`, `/rate`
- `GET/POST /api/forum/posts`
- `GET/POST /api/forum/posts/:id/comments` (mendukung `parent_id` untuk reply nested)
- `POST /api/files/upload` (validasi MIME + ekstensi whitelist + size limit)
- `GET /api/notifications` + `PATCH /api/notifications/:id/read`
- `POST /api/ai/chat` (AI assistant: kombinasi cari dokumen + ringkasan + opsional ke OpenAI bila API key dipasang di config)

### 2. Database (MySQL) — tabel utama
- `users` (id, name, email, password_hash, role, department, position, points, status [`pending|active|inactive|rejected`], avatar, created_at)
- `knowledge_items` (id, title, description, category, type, tags, author_id, status, file_path, file_url, file_size, version, views, downloads, likes, rating_avg, rating_count, created_at, updated_at)
- `knowledge_files` (untuk video: simpan apakah dari `url` atau `upload`)
- `bookmarks`, `favorites`, `downloads_log`, `ratings`
- `forum_posts` (id, title, content, author_id, category, tags, pinned, views, likes, created_at)
- `forum_comments` (id, post_id, author_id, parent_id [nullable→reply], content, likes, created_at) — **tree threading**
- `points_log` (user_id, points, reason, ref_type, ref_id, created_at) — audit poin
- `notifications` (user_id, type, title, message, link, read, created_at)
- `ai_chat_log` (user_id, message, response, created_at)
- `files` (id, owner_id, original_name, stored_name, mime, size, sha256, created_at)
- `sessions` (untuk JWT revoke list opsional)

### 3. Frontend — hapus semua dummy/localStorage
- Pindahkan semua data dari `useStore.ts` (mockUser, knowledgeItems, courses, notifications, forumPosts) ke fetch dari API
- Tambah `api.ts` client (fetch wrapper dengan auth)
- Tambah halaman **Login** dan **Register** (dengan pesan "menunggu persetujuan admin")
- Tambah halaman **Admin Approval Queue**

### 4. Forum Pop-up Diskusi Real-time + Reply Spesifik
- Modal detail post berubah jadi **pop-up diskusi penuh**:
  - List comment dengan **threading nested** (reply ke komentar tertentu)
  - Hover komentar → tombol "Balas" yang menampilkan komentar yang dibalas di atas input
  - Polling endpoint `GET /api/forum/posts/:id/comments?since=<last_id>` tiap 3 detik untuk update realtime
  - Animasi muncul untuk komentar baru
  - Like per komentar, Edit/Delete oleh author
  - Mention `@nama` (auto-suggest dari user yang aktif di diskusi)

### 5. Fix Sidebar Toggle
- Saat ini: Sidebar `fixed left-0` tidak ikut bergeser saat `sidebarOpen=false`, hanya konten yang bergeser → sidebar terlihat sebagian
- Fix: tambah `translate-x-[-100%]` ke Sidebar saat tertutup + transition

### 6. Sistem Poin (Real)
| Aktivitas | Poin |
|-----------|------|
| Registrasi disetujui | +50 |
| Upload knowledge | +5 |
| Knowledge dipublikasikan (di-approve) | +20 |
| Knowledge diunduh user lain | +1 / download |
| Knowledge mendapat rating ≥4 | +3 |
| Post forum baru | +3 |
| Komentar/balasan forum | +1 |
| Komentar di-like | +1 / like |
- Disimpan di `points_log` untuk audit, total dihitung dari sum atau cache di `users.points`
- UI: Level progress di Sidebar mengambil data nyata, ada halaman riwayat poin di Profil

### 7. Video Knowledge: URL atau Upload File
- Di Upload Modal, saat tipe = `video`, tampil radio "URL (YouTube/Vimeo/MP4)" vs "Upload File MP4/WebM"
- Validasi URL menggunakan regex YouTube/Vimeo/file MP4 direct
- File MP4 max 200MB, MIME whitelist `video/mp4,video/webm`

### 8. AI Knowledge Assistant Pintar
- Saat user upload file: backend ekstrak teks (PDF via `smalot/pdfparser` / shell `pdftotext`, DOCX via parsing XML, TXT langsung) dan simpan ke kolom `extracted_text`
- Endpoint `/api/ai/chat`:
  - Lakukan full-text search di `knowledge_items` + `extracted_text`
  - Ambil top-3 dokumen relevan, tampilkan ringkasan + link
  - Jika `OPENAI_API_KEY` dikonfigurasi → kirim ke OpenAI dengan konteks knowledge, jika tidak → fallback heuristic
- Sistem prompt mencakup info "Anda adalah asisten KMS BPSDMD SULUT; berikut struktur menu/fitur..."

### 9. Keamanan
- Hash password: `password_hash` (Argon2id)
- JWT: HMAC-SHA256, secret di config (bukan di repo)
- CSRF: token untuk state-changing endpoint via header `X-CSRF-Token`
- XSS: semua output text di-escape; konten user pakai whitelist HTML (purifier sederhana)
- SQLi: 100% prepared statements (PDO)
- File Upload:
  - Whitelist ekstensi & MIME
  - Random filename (UUID), original name disimpan di DB
  - `uploads/.htaccess` block PHP/exec
  - Cek magic bytes (`finfo`) bukan hanya MIME header
  - Size limit per file + per user
  - SHA-256 dedup
- Rate limiting login (max 5 percobaan / 5 menit per IP+email)
- Audit log untuk aksi admin

### 10. Branding
- Footer Sidebar `BPSDMD Sulawesi Utara · v2.0` → **`Created By Vanni Onibala`**

## Output Akhir
1. Pull Request ke repository GitHub baru (akan saya buat dengan nama `kotamanadonetorg-byte/kms-bpsdmd-sulut`)
2. File `DEPLOY-CPANEL.md` dengan panduan langkah-demi-langkah upload ke cPanel:
   - Buat database MySQL via cPanel MySQL Databases
   - Import `schema.sql` via phpMyAdmin
   - Edit `api/config.php` (DB credentials, JWT_SECRET, opsional OPENAI_API_KEY)
   - Upload folder `dist/` ke `public_html/`
   - Set permission `uploads/` ke 755
   - Buat akun admin pertama via `php api/scripts/seed_admin.php` (atau via SQL insert di guide)

## Estimasi Waktu
Pengerjaan berat — saya kerjakan tanpa berhenti dan akan kirim PR begitu siap. Saya akan kirim update saat milestone utama selesai.
