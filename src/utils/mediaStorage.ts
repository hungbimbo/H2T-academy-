// Client-side media validation, image compression (for localStorage),
// IndexedDB storage for uploaded course lesson videos, and device ID helpers.

const IDB_NAME = 'h2t_academy_media_db';
const IDB_STORE = 'lesson_videos';
const IDB_VERSION = 1;
const DEVICE_ID_STORAGE_KEY = 'h2t_device_id_v1';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
]);

export function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageSrc(src: string | undefined): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) {
    return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
  }
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) {
    return !trimmed.includes('..');
  }
  return isSafeHttpUrl(trimmed);
}

export function isSafeVideoUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('idb://')) {
    return /^idb:\/\/[a-zA-Z0-9_-]+$/.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'DEV-SSR';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^DEV-[A-Z0-9]{8,}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(6);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join('');
    const deviceId = `DEV-${hex}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
    return deviceId;
  } catch {
    return 'DEV-SESSION';
  }
}

export async function readAndCompressImageFile(
  file: File,
  maxDimension = 960,
  quality = 0.82
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Dung lượng ảnh tối đa 10 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const compressed = canvas.toDataURL(outputType, quality);
      // If PNG came out too huge (> 450KB), re-encode as JPEG
      if (compressed.length > 450_000 && outputType === 'image/png') {
        resolve(canvas.toDataURL('image/jpeg', quality));
      } else {
        resolve(compressed);
      }
    };
    img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    img.src = rawDataUrl;
  });
}

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('Trình duyệt không hỗ trợ lưu trữ video cục bộ (IndexedDB).'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở kho lưu trữ video.'));
  });
}

export async function extractVideoDurationSec(file: File): Promise<number | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.remove();
    };
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0
        ? Math.max(10, Math.round(video.duration))
        : null;
      cleanup();
      resolve(dur);
    };
    video.onerror = () => {
      cleanup();
      resolve(null);
    };
    video.src = objectUrl;
  });
}

export async function saveLessonVideo(file: File): Promise<{
  videoUrl: string;
  fileName: string;
  durationSec: number | null;
}> {
  const lowerType = file.type.toLowerCase();
  const hasVideoExt = /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name);
  if (!ALLOWED_VIDEO_TYPES.has(lowerType) && !hasVideoExt) {
    throw new Error('Chỉ hỗ trợ tải lên video định dạng MP4, WebM hoặc MOV.');
  }
  if (file.size > 250 * 1024 * 1024) {
    throw new Error('Dung lượng video tối đa 250 MB cho mỗi bài giảng.');
  }

  const key = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const durationSec = await extractVideoDurationSec(file);
  const db = await openMediaDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Lỗi khi lưu video vào bộ nhớ trình duyệt.'));
  });

  return {
    videoUrl: `idb://${key}`,
    fileName: file.name,
    durationSec,
  };
}

export async function getLessonVideoBlobUrl(videoUrl: string): Promise<string | null> {
  if (!videoUrl) return null;
  if (!videoUrl.startsWith('idb://')) {
    return isSafeHttpUrl(videoUrl) ? videoUrl.trim() : null;
  }
  const key = videoUrl.slice('idb://'.length);
  if (!/^[a-zA-Z0-9_-]+$/.test(key)) return null;
  try {
    const db = await openMediaDB();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function deleteLessonVideo(videoUrl: string | undefined): Promise<void> {
  if (!videoUrl || !videoUrl.startsWith('idb://')) return;
  const key = videoUrl.slice('idb://'.length);
  if (!/^[a-zA-Z0-9_-]+$/.test(key)) return;
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore cleanup errors
  }
}
