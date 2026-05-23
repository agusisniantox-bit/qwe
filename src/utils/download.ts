/**
 * Download a file with progress reporting (and ETA).
 * Uses XMLHttpRequest because fetch() does not expose download progress on
 * all browsers (ReadableStream-based progress is not universally supported).
 *
 * Returns a controller object with `cancel()` method.
 */
export interface DownloadProgress {
  loaded: number;       // bytes downloaded
  total: number;        // total size in bytes (0 if unknown)
  percent: number;      // 0..100; 0 if unknown
  speed: number;        // bytes per second (smoothed)
  etaSec: number;       // seconds remaining (Infinity if unknown)
}

export interface DownloadController {
  cancel: () => void;
}

export interface DownloadOpts {
  url: string;
  filename?: string;            // suggested filename (Save As)
  onProgress?: (p: DownloadProgress) => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
}

/**
 * Trigger a browser download for blob, prompting Save As.
 */
function triggerSave(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadFileWithProgress(opts: DownloadOpts): DownloadController {
  const xhr = new XMLHttpRequest();
  xhr.open('GET', opts.url, true);
  xhr.responseType = 'blob';

  let lastTime = performance.now();
  let lastLoaded = 0;
  let smoothedSpeed = 0;

  xhr.addEventListener('progress', (ev) => {
    const total = ev.lengthComputable ? ev.total : 0;
    const loaded = ev.loaded;

    const now = performance.now();
    const dt = (now - lastTime) / 1000;
    if (dt > 0.2) {                                    // sample every ~200 ms
      const inst = (loaded - lastLoaded) / dt;        // bytes/sec
      smoothedSpeed = smoothedSpeed === 0 ? inst : smoothedSpeed * 0.7 + inst * 0.3;
      lastTime = now;
      lastLoaded = loaded;
    }
    const percent = total > 0 ? Math.min(100, (loaded / total) * 100) : 0;
    const remain  = total > 0 ? Math.max(0, total - loaded) : 0;
    const etaSec  = smoothedSpeed > 0 && total > 0 ? remain / smoothedSpeed : Infinity;

    opts.onProgress?.({ loaded, total, percent, speed: smoothedSpeed, etaSec });
  });

  xhr.addEventListener('load', () => {
    if (xhr.status >= 200 && xhr.status < 300) {
      const blob = xhr.response as Blob;
      // Try to extract filename from Content-Disposition
      const cd = xhr.getResponseHeader('Content-Disposition') ?? '';
      let fname = opts.filename ?? 'download';
      const match = /filename\*?=(?:UTF-8''|")?([^";]+)"?/i.exec(cd);
      if (match) fname = decodeURIComponent(match[1]);
      // Final progress tick (100%)
      opts.onProgress?.({
        loaded: blob.size,
        total: blob.size,
        percent: 100,
        speed: smoothedSpeed,
        etaSec: 0,
      });
      triggerSave(blob, fname);
      opts.onDone?.();
    } else {
      opts.onError?.(new Error(`HTTP ${xhr.status}`));
    }
  });
  xhr.addEventListener('error', () => opts.onError?.(new Error('Network error')));
  xhr.addEventListener('abort', () => opts.onError?.(new Error('Cancelled')));

  xhr.send();

  return { cancel: () => xhr.abort() };
}

/** Format bytes for UI ("1.2 MB"). */
export function formatBytes(b: number): string {
  if (!b || b < 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = b;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Format seconds as "12s" / "1m 23s" / "—" */
export function formatEta(sec: number): string {
  if (!isFinite(sec) || sec <= 0) return '—';
  if (sec < 60) return `${Math.ceil(sec)} dtk`;
  const m = Math.floor(sec / 60);
  const s = Math.ceil(sec % 60);
  return `${m}m ${s}d`;
}
