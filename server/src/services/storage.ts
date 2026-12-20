import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

export interface StoredFileMeta {
  storageKey: string;
  absolutePath: string;
}

export type AllowedMimeType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

const MIME_TO_EXT: Record<AllowedMimeType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/**
 * Validates real file signature (magic bytes) so spoofed extensions are rejected.
 */
export function detectMagicMimeType(buffer: Buffer): AllowedMimeType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

export function sanitizeDisplayFilename(raw: string): string {
  return path.basename(raw).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'document';
}

export function createDownloadToken(
  docId: string,
  userId: string,
  expiresInSec = 300
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSec;
  const payload = `${docId}.${userId}.${exp}`;
  const sig = crypto.createHmac('sha256', env.SESSION_SECRET).update(payload).digest('hex');
  return `${exp}.${sig}`;
}

export function verifyDownloadToken(
  token: string,
  docId: string,
  userId: string
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sigHex] = parts;
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedPayload = `${docId}.${userId}.${exp}`;
  const expectedSig = crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(expectedPayload)
    .digest('hex');

  const sigBuf = Buffer.from(sigHex, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

/**
 * Private file storage service pointing to PRIVATE_UPLOAD_DIR.
 * Files stored here are NEVER exposed via express.static.
 */
export class PrivateStorageService {
  private readonly rootDir: string;

  constructor(uploadDir: string = env.PRIVATE_UPLOAD_DIR) {
    // Resolve relative to server/ root when relative path is given
    this.rootDir = path.isAbsolute(uploadDir)
      ? uploadDir
      : path.resolve(__dirname, '../../', uploadDir);
  }

  getRootDirectory(): string {
    return this.rootDir;
  }

  resolveStorageKey(storageKey: string): StoredFileMeta {
    const safeKey = path.basename(storageKey);
    const resolved = path.resolve(this.rootDir, safeKey);
    const rootWithSep = this.rootDir.endsWith(path.sep) ? this.rootDir : this.rootDir + path.sep;
    if (!resolved.startsWith(rootWithSep)) {
      throw new Error('Invalid storage path traversal attempt');
    }
    return {
      storageKey: safeKey,
      absolutePath: resolved,
    };
  }

  async savePrivateFile(
    buffer: Buffer,
    detectedMime: AllowedMimeType
  ): Promise<{ storageKey: string }> {
    await fs.promises.mkdir(this.rootDir, { recursive: true });
    const ext = MIME_TO_EXT[detectedMime];
    const storageKey = `${crypto.randomUUID()}${ext}`;
    const { absolutePath } = this.resolveStorageKey(storageKey);
    await fs.promises.writeFile(absolutePath, buffer);
    return { storageKey };
  }

  async readPrivateFile(storageKey: string): Promise<Buffer> {
    const { absolutePath } = this.resolveStorageKey(storageKey);
    return fs.promises.readFile(absolutePath);
  }

  async deletePrivateFile(storageKey: string | null | undefined): Promise<void> {
    if (!storageKey) return;
    try {
      const { absolutePath } = this.resolveStorageKey(storageKey);
      await fs.promises.unlink(absolutePath);
    } catch {
      // Ignore missing file on disk
    }
  }
}

export const privateStorage = new PrivateStorageService();
