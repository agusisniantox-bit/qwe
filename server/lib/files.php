<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/response.php';

/**
 * Validate and store an uploaded file. Returns metadata array.
 * Throws RuntimeException on validation failure.
 *
 * @param array $file   The $_FILES[<field>] array
 * @param string $type  Knowledge type (modul/sop/video/...) — drives allowed MIME/ext
 * @param string $subdir Subdirectory inside uploads/ (e.g. 'knowledge', 'avatars', 'thumbnails')
 */
function store_uploaded_file(array $file, string $type, string $subdir = 'knowledge'): array {
    if (!isset($file['error']) || is_array($file['error'])) {
        throw new RuntimeException('Invalid upload payload');
    }
    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Upload error: code ' . $file['error']);
    }
    if (!is_uploaded_file($file['tmp_name'])) {
        throw new RuntimeException('Tidak ada file yang diunggah');
    }

    $cfg = kms_config()['uploads'];
    $maxBytes = (int)$cfg['max_size_mb'] * 1024 * 1024;
    if ($file['size'] > $maxBytes) {
        throw new RuntimeException("Ukuran file melebihi batas {$cfg['max_size_mb']}MB");
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($file['tmp_name']);
    $allowed_mime = $cfg['allowed_mime'][$type] ?? null;
    $allowed_ext = $cfg['allowed_ext'][$type] ?? null;
    if (!$allowed_mime || !$allowed_ext) {
        throw new RuntimeException('Tipe knowledge tidak dikenali');
    }
    if (!in_array($mime, $allowed_mime, true)) {
        throw new RuntimeException("Tipe MIME tidak diizinkan untuk jenis ini: $mime");
    }

    $origName = basename((string)$file['name']);
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowed_ext, true)) {
        throw new RuntimeException("Ekstensi file tidak diizinkan: .$ext");
    }

    // Random filename to prevent overwrites & directory traversal
    $safeBase = bin2hex(random_bytes(16));
    $newName  = "$safeBase.$ext";

    $baseDir = rtrim($cfg['dir'], '/');
    $destDir = "$baseDir/$subdir";
    if (!is_dir($destDir) && !mkdir($destDir, 0775, true) && !is_dir($destDir)) {
        throw new RuntimeException('Gagal membuat folder upload');
    }
    $destPath = "$destDir/$newName";
    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        throw new RuntimeException('Gagal menyimpan file ke disk');
    }

    // Compute SHA-256 for dedup / forensic
    $sha = hash_file('sha256', $destPath);

    return [
        'subdir'    => $subdir,
        'file'      => $newName,
        'relpath'   => "$subdir/$newName",
        'public_url'=> rtrim($cfg['public_url'], '/') . "/$subdir/" . rawurlencode($newName),
        'original'  => $origName,
        'mime'      => $mime,
        'size'      => (int)$file['size'],
        'sha256'    => $sha,
        'ext'       => $ext,
    ];
}

/**
 * Best-effort text extraction from uploaded knowledge files for AI search.
 * Returns plain text (max 200KB to keep DB row small).
 */
function extract_text_from_file(string $absPath, string $mime, string $ext): string {
    $text = '';
    try {
        if (in_array($ext, ['txt','md','csv'], true)) {
            $text = (string)@file_get_contents($absPath, false, null, 0, 1024 * 1024);
        } elseif ($ext === 'pdf') {
            if (function_exists('shell_exec') && trim((string)@shell_exec('which pdftotext 2>/dev/null')) !== '') {
                $escaped = escapeshellarg($absPath);
                $text = (string)@shell_exec("pdftotext -enc UTF-8 -layout -nopgbrk $escaped - 2>/dev/null");
            }
        } elseif (in_array($ext, ['docx','xlsx','pptx'], true)) {
            // Office Open XML — concat document.xml strings
            $zip = new ZipArchive();
            if ($zip->open($absPath) === true) {
                $targets = [
                    'docx' => ['word/document.xml'],
                    'xlsx' => ['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'],
                    'pptx' => array_filter(array_map(fn($i)=>'ppt/slides/slide'.($i+1).'.xml', range(0,40)), fn($p)=>$zip->locateName($p) !== false),
                ][$ext] ?? [];
                $blob = '';
                foreach ($targets as $f) {
                    $idx = $zip->locateName($f);
                    if ($idx !== false) {
                        $blob .= ' ' . $zip->getFromIndex($idx);
                    }
                }
                $zip->close();
                $text = trim((string)strip_tags(str_replace(['<', '>'], [' <', '> '], $blob)));
            }
        }
    } catch (Throwable $e) {
        $text = '';
    }

    if ($text === '') return '';

    // Normalize whitespace, collapse repeats
    $text = preg_replace('/\s+/u', ' ', $text) ?? $text;
    $text = trim($text);

    // cap at 200 KB
    if (strlen($text) > 200_000) {
        $text = substr($text, 0, 200_000);
    }
    return $text;
}

/** Delete a stored file under uploads/. Returns bool */
function delete_uploaded(string $relPath): bool {
    if ($relPath === '' || str_contains($relPath, '..')) return false;
    $abs = rtrim(kms_config()['uploads']['dir'], '/') . '/' . ltrim($relPath, '/');
    if (is_file($abs)) return @unlink($abs);
    return false;
}
