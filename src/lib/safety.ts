import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';
import { VALIDATION_LIMITS } from '../types/vybemate';

const BLOCKED_TERMS = [
  'kill yourself',
  'kys',
  'nazi',
  'slur_placeholder',
  'buy followers',
  'crypto giveaway',
  'whatsapp me at',
  'telegram @',
];

const SUSPICIOUS_URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/i;

export function moderateContent(rawText: string, allowLinks = false): {
  ok: boolean;
  cleaned: string;
  reason?: string;
} {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const lowered = cleaned.toLowerCase();

  for (const term of BLOCKED_TERMS) {
    if (lowered.includes(term)) {
      return {
        ok: false,
        cleaned,
        reason: 'Your message contains restricted language or spam patterns.',
      };
    }
  }

  if (!allowLinks && SUSPICIOUS_URL_REGEX.test(cleaned)) {
    return {
      ok: false,
      cleaned,
      reason: 'External links are blocked in profile bios and chats for member safety.',
    };
  }

  return { ok: true, cleaned };
}

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  actionKey: string,
  maxEvents: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = rateBuckets.get(actionKey) ?? [];
  const active = prev.filter((ts) => now - ts < windowMs);

  if (active.length >= maxEvents) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(actionKey, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  rateBuckets.set(actionKey, active);
  return { allowed: true, retryAfterSec: 0 };
}

export function calculateAgeFromBirthDate(birthDateIso: string): {
  valid: boolean;
  age: number;
  birthYear: number;
} {
  if (!birthDateIso) {
    return { valid: false, age: 0, birthYear: 0 };
  }
  const parsed = new Date(`${birthDateIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, age: 0, birthYear: 0 };
  }

  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }

  const birthYear = parsed.getFullYear();
  const valid = age >= VALIDATION_LIMITS.MIN_AGE && age <= VALIDATION_LIMITS.MAX_AGE;
  return { valid, age, birthYear };
}

export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, VALIDATION_LIMITS.USERNAME_MAX);
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  if (url.startsWith('https://')) return true;
  if (url.startsWith('data:image/jpeg;base64,')) return true;
  if (url.startsWith('data:image/png;base64,')) return true;
  if (url.startsWith('data:image/webp;base64,')) return true;
  if (url.startsWith('data:audio/')) return true;
  return false;
}

async function compressImageFile(
  file: File,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image compression failed'));
            return;
          }
          resolve({ blob, dataUrl });
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file'));
    };
    img.src = objectUrl;
  });
}

export async function uploadImageAsset(
  file: File,
  storagePath: string,
  options?: { allowCompactFallback?: boolean }
): Promise<{ url: string; usedFallback: boolean }> {
  const { blob, dataUrl } = await compressImageFile(file, 900, 0.8);

  try {
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    const downloadUrl = await getDownloadURL(storageRef);
    return { url: downloadUrl, usedFallback: false };
  } catch {
    if (options?.allowCompactFallback) {
      const compact = await compressImageFile(file, 360, 0.55);
      if (compact.dataUrl.length <= 60000) {
        return { url: compact.dataUrl, usedFallback: true };
      }
    }
    // Keep URL within 2048 chars for public profile schema if Storage bucket is not yet enabled
    return { url: dataUrl, usedFallback: true };
  }
}

export function formatRelativeTime(timestampMs?: number): string {
  if (!timestampMs) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
