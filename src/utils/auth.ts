import { Member } from '../types';

const TEMP_PASSWORD_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const GUEST_MEMBER: Member = {
  id: 'GUEST-VISITOR',
  name: 'Khách chưa đăng nhập',
  email: '',
  phone: '',
  role: 'guest',
  status: 'active',
  joinedAt: '',
  affiliateCode: '',
  points: 0,
  pendingCommissionVND: 0,
  totalWithdrawnVND: 0,
  totalSpentVND: 0,
  enrolledCourseIds: [],
  studyAccessCodes: [],
};

export function generateTemporaryPassword(): string {
  const bytes = new Uint8Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < bytes.length; i++) {
    code += TEMP_PASSWORD_CHARSET[bytes[i] % TEMP_PASSWORD_CHARSET.length];
  }
  return `H2T-${code.slice(0, 4)}-${code.slice(4)}`;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic multi-round FNV-1a digest for restricted contexts
  let h1 = 2166136261;
  let h2 = 3735928559;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 2246822519);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPassword(
  password: string,
  salt: string | undefined,
  expectedHash: string | undefined
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashPassword(password, salt);
  return computed === expectedHash;
}
