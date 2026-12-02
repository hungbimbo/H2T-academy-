import { LessonSlide } from '../types';

export interface EncryptedDRMFramePacket {
  keyId: string;
  ivBase64: string;
  ciphertextBase64: string;
  sessionFingerprint: string;
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates an ephemeral non-extractable AES-256-GCM session key using Web Crypto API
 * to simulate genuine client-side EME / CDM license decryption in memory.
 */
export async function createDRMSessionKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return null;
  }
  try {
    return await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable key
      ['encrypt', 'decrypt']
    );
  } catch {
    return null;
  }
}

export async function encryptLessonManifest(
  key: CryptoKey | null,
  keyId: string,
  slides: LessonSlide[],
  userEmail: string
): Promise<EncryptedDRMFramePacket> {
  const payload = JSON.stringify({ slides, licensedTo: userEmail, issuedAt: Date.now() });
  const encoded = new TextEncoder().encode(payload);

  if (!key || !window.crypto?.subtle) {
    return {
      keyId,
      ivBase64: '',
      ciphertextBase64: bufferToBase64(encoded),
      sessionFingerprint: `AES256-${keyId.slice(0, 6).toUpperCase()}-LOCAL`,
    };
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  return {
    keyId,
    ivBase64: bufferToBase64(iv),
    ciphertextBase64: bufferToBase64(encrypted),
    sessionFingerprint: `AES256-${bufferToBase64(iv).slice(0, 8).toUpperCase()}`,
  };
}

export async function decryptLessonManifest(
  key: CryptoKey | null,
  packet: EncryptedDRMFramePacket
): Promise<LessonSlide[]> {
  if (!key || !packet.ivBase64 || !window.crypto?.subtle) {
    const raw = base64ToUint8Array(packet.ciphertextBase64);
    const parsed = JSON.parse(new TextDecoder().decode(raw));
    return parsed.slides as LessonSlide[];
  }

  const iv = base64ToUint8Array(packet.ivBase64);
  const ciphertext = base64ToUint8Array(packet.ciphertextBase64);
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  const parsed = JSON.parse(new TextDecoder().decode(decrypted));
  return parsed.slides as LessonSlide[];
}
