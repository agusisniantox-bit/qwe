# Panduan Deploy KMS BPSDMD SULUT ke cPanel

Aplikasi ini terdiri dari:

- **Backend PHP** (folder `server/`) — REST API ke MySQL/MariaDB. **Kompatibel PHP 7.4 / 8.0 / 8.1 / 8.2 / 8.3**.
- **Frontend React** (folder `src/`) — build statis ke `dist/`

Stack ini dirancang agar kompatibel dengan cPanel hosting umum (PHP + MySQL, tanpa Node.js Passenger). Sudah diuji jalan di PHP 7.4 menggunakan polyfill untuk `str_contains` / `str_starts_with` / `str_ends_with` / `array_is_list` (lihat `server/lib/compat.php`).

---

## 1. Persiapan Database (MySQL/MariaDB)

1. Masuk **cPanel → MySQL Databases**.
2. Buat database baru, mis. `akun_kms`.
3. Buat user MySQL baru dan beri password kuat.
4. **Add user to database** dengan hak akses ALL PRIVILEGES.
5. Catat: `nama_db`, `db_user`, `db_password`.

Import schema:

- Masuk **cPanel → phpMyAdmin** → pilih database → tab **Import** → upload `server/schema.sql`.
- Schema membuat semua tabel + akun admin awal:
  - email: `admin@bpsdmd.go.id`
  - password: `Admin#12345` (segera ganti setelah login pertama!)

---

## 2. Upload File ke cPanel

Aplikasi sudah didesain agar **dapat dipasang di folder manapun** di bawah `public_html/`. Anda boleh memilih:

- `public_html/` (akses lewat `https://domain-anda.com/`)
- `public_html/kms/` (akses lewat `https://domain-anda.com/kms/`)
- `public_html/knowledge/` (akses lewat `https://domain-anda.com/knowledge/`)
- ...nama folder bebas

Tidak perlu rebuild — script auto-detect path dari URL halaman.

Struktur folder yang dibutuhkan (`<BASE>` = folder pilihan Anda):

```
<BASE>/
├── index.html              ← dari folder dist/
├── assets/                 ← dari folder dist/assets/
├── .htaccess               ← SPA rewrite (sudah disertakan di ZIP)
├── api/
│   ├── index.php
│   ├── .htaccess
│   ├── config.php          ← di-rename dari config.example.php + diisi
│   ├── controllers/
│   ├── lib/
│   ├── schema.sql
│   └── uploads/            ← folder writable (chmod 775)
```

**Langkah:**

1. Di komputer lokal, jalankan build (opsional — ZIP siap-pakai sudah disertakan):
   ```bash
   npm install
   npm run build
   ```
   Output build ada di folder `dist/`.

2. Upload **isi** folder `dist/` ke `<BASE>/` di cPanel (file `index.html` + folder `assets/`).

3. Upload **seluruh** folder `server/` ke `<BASE>/api/`.

4. Salin `<BASE>/api/htaccess-frontend.txt` ke `<BASE>/.htaccess` (atau pakai file `.htaccess` yang sudah ada di ZIP — sudah subdir-agnostic, tidak perlu edit `RewriteBase`).

5. Di cPanel File Manager:
   - Rename `<BASE>/api/config.example.php` → `<BASE>/api/config.php`.
   - Edit `config.php`, isi nilai yang sesuai (lihat bagian 3).
   - Pastikan `<BASE>/api/uploads/` ada dan permission **0775** (folder ini akan menampung file user).
   - Jangan ubah `<BASE>/api/uploads/.htaccess` (mencegah eksekusi PHP di folder upload).

> Bagaimana cara kerjanya?  
> • Frontend di-build dengan `base: './'` (Vite) → semua aset pakai path relatif.  
> • `index.html` punya script kecil yang menyetel `<base href="...">` ke direktori tempat ia berada (dideteksi dari `window.location`), jadi `fetch('api/...')` & link aset selalu resolve benar.  
> • Backend `api/index.php` auto-detect prefix dari `$_SERVER['SCRIPT_NAME']`, jadi route patterns tetap simpel.

---

## 3. Isi `server/config.php`

Edit `public_html/api/config.php`:

```php
return [
    // Database
    'db_host'   => 'localhost',
    'db_name'   => 'akun_kms',           // ganti
    'db_user'   => 'akun_dbuser',         // ganti
    'db_pass'   => 'PASSWORD_KUAT_DI_SINI',
    'db_charset'=> 'utf8mb4',

    // JWT (WAJIB diganti — minimal 32 karakter acak)
    'jwt_secret' => 'GANTI_DENGAN_RANDOM_64_CHARACTER_STRING',
    'jwt_ttl'    => 60 * 60 * 12,         // 12 jam

    // Upload
    'upload_dir'      => __DIR__ . '/uploads',
    'upload_max_size' => 50 * 1024 * 1024,  // 50 MB
    'upload_allowed_mime' => [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'image/jpeg','image/png','image/gif','image/webp',
        'video/mp4','video/webm','video/quicktime',
        'audio/mpeg','audio/mp4','audio/wav',
        'text/plain','text/csv',
        'application/zip','application/x-zip-compressed',
    ],

    // AI (opsional). Jika diisi, AI Assistant akan menghubungi OpenAI.
    // Kosongkan untuk pakai jawaban berbasis pencarian knowledge lokal saja.
    'openai_api_key' => '',
    'openai_model'   => 'gpt-4o-mini',

    // Seed admin awal (hanya jalan jika tabel users kosong via scripts/seed.php)
    'seed_admin' => [
        'email'    => 'admin@bpsdmd.go.id',
        'password' => 'Admin#12345',
        'name'     => 'Administrator',
    ],
];
```

**PENTING:**
- Jangan commit `config.php` ke git (sudah di `.gitignore`).
- Ganti `jwt_secret` dengan string acak panjang. Bisa generate dengan:
  ```bash
  openssl rand -base64 48
  ```

---

## 4. SPA Rewrite (`<BASE>/.htaccess`)

Karena React adalah SPA, semua route non-API harus diarahkan ke `index.html`. ZIP deploy sudah menyertakan `.htaccess` siap-pakai (tidak memakai `RewriteBase`, sehingga **jalan di folder manapun**):

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On

  # File / folder yang ada, langsung serve
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  # Biar `api/` dan `uploads/` ditangani .htaccess masing-masing
  RewriteRule ^api/ - [L]
  RewriteRule ^uploads/ - [L]

  # Fallback ke index.html untuk SPA
  RewriteRule . index.html [L]
</IfModule>
```

`<BASE>/api/.htaccess` — meneruskan request ke `index.php`, juga tanpa `RewriteBase`.

`<BASE>/api/uploads/.htaccess` — memblok eksekusi PHP/HTML/JS di folder upload (keamanan).

---

## 5. Verifikasi

Ganti `<BASE-URL>` dengan URL aplikasi Anda (mis. `https://domain-anda.com/` jika di root, atau `https://domain-anda.com/kms/`).

1. Buka `<BASE-URL>api/health` — harus dapat respons JSON `{"ok":true,...}`.
2. Buka `<BASE-URL>` — landing page muncul.
3. Login dengan akun seed admin → ganti password → mulai mengundang user.
4. Tes upload file di Knowledge Repository → cek folder `api/uploads/` terisi.
5. Tes registrasi user baru dari halaman publik → cek di **Manajemen User → Pending Approval** (hanya admin).

---

## 6. Akun Admin Awal

Akun yang dibuat schema:

| Email                  | Password      | Role         |
|------------------------|---------------|--------------|
| admin@bpsdmd.go.id     | Admin#12345   | super_admin  |

**GANTI PASSWORD SEGERA SETELAH LOGIN PERTAMA.**

---

## 7. Fitur Utama

### Registrasi User (perlu approval admin)
- User mengisi form di `/register`.
- Akun tersimpan dengan `status='pending'`, tidak bisa login sampai admin approve.
- Notifikasi muncul untuk semua admin/super_admin.
- Admin buka **Manajemen User → Pending Approval**, klik **Approve** atau **Reject**.

### Forum Realtime + Reply Threading
- Buka **Forum & Kolaborasi**, klik diskusi → pop-up modal muncul.
- Polling 3 detik mengambil komentar terbaru otomatis (tanpa reload).
- Klik tombol Reply pada komentar tertentu → balasan tertaut sebagai child (parentId).
- Bisa like / hapus komentar sendiri.

### Sistem Poin
- Aturan default (di `server/lib/points.php`):
  - Upload knowledge: +20
  - Knowledge di-publish reviewer: +30 ke author
  - Posting forum: +5
  - Komentar / reply: +2
  - Login harian pertama: +1
- Setiap perubahan tercatat di tabel `points_log` (audit trail).

### Knowledge Video — URL atau Upload File
- Saat upload knowledge dengan `type=video`, ada pilihan **URL** atau **Upload File**.
- URL: tempel link YouTube / Vimeo / link langsung. Disimpan ke field `video_url`.
- Upload File: pilih file `.mp4` / `.webm` / `.mov`. Disimpan ke `uploads/` dan link disimpan ke `file_path`.

### AI Knowledge Assistant
- Buka **AI Assistant** dari sidebar atau widget bawah kanan.
- Mengerti konteks: registrasi, poin, video, forum, struktur sistem.
- Mencari knowledge base (FULLTEXT MySQL, fallback LIKE) dan menyimpulkan jawaban.
- Bila `openai_api_key` di-set, akan kirim konteks + pertanyaan ke OpenAI untuk respons natural.
- Tanpa API key, tetap memberi jawaban berbasis hasil pencarian lokal + jawaban deterministik.

### Sidebar Collapse / Expand
- Klik ikon menu di header (≡) untuk toggle.
- Di desktop: sidebar geser keluar/masuk, area konten ikut bergeser (margin transition).
- Di mobile: sidebar tampil sebagai overlay dengan backdrop blur.

---

## 8. Pemeliharaan & Backup

- **Backup database:** cPanel → Backup → MySQL Database Backup.
- **Backup uploads:** zip `public_html/api/uploads/` secara berkala.
- **Update aplikasi:** upload ulang `dist/` (frontend) atau file di `server/` (backend) ke posisi yang sama. Jangan timpa `config.php` dan folder `uploads/`.

---

## 9. Keamanan

- Password user di-hash dengan **Argon2id**.
- Semua query DB pakai **prepared statements** → aman dari SQL injection.
- Upload file diperiksa **MIME type + ekstensi + ukuran**.
- Folder `uploads/` punya `.htaccess` yang memblokir eksekusi PHP/JS/HTML.
- JWT bearer token disimpan di localStorage frontend (hanya token + preferensi UI, tidak ada data aplikasi).
- Rate limiting login (5 percobaan / 15 menit / IP) untuk mencegah brute force.

---

Selamat menggunakan KMS BPSDMD SULUT — **Created By Vanni Onibala**.
