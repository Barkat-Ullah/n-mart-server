import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Request } from 'express';
import { ApiError } from './ApiError';

export const RESUME_STORAGE_DIR = path.resolve(process.cwd(), 'uploads', 'resumes');

export const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const ALLOWED_EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const ALLOWED_MIME_TO_EXTENSION: Readonly<Record<string, string>> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

const SAFE_RESUME_FILENAME_REGEX = /^resume_[0-9]+_[a-f0-9]+\.(pdf|doc|docx)$/i;

export interface SavedResumeFile {
  filename: string;
  originalName: string;
  mimeType: string;
  bytes: number;
  relativeUrl: string;
}

export function isAllowedResumeFile(originalName: string, mimeType: string): boolean {
  const ext = path.extname(originalName).toLowerCase();
  if (ext in ALLOWED_EXTENSION_TO_MIME) {
    if (
      mimeType === 'application/octet-stream' ||
      mimeType in ALLOWED_MIME_TO_EXTENSION ||
      !mimeType
    ) {
      return true;
    }
  }
  return mimeType in ALLOWED_MIME_TO_EXTENSION;
}

function resolveExtension(originalName: string, mimeType: string): string {
  const ext = path.extname(originalName).toLowerCase();
  if (ext in ALLOWED_EXTENSION_TO_MIME) {
    return ext;
  }
  const fromMime = ALLOWED_MIME_TO_EXTENSION[mimeType];
  if (fromMime) {
    return fromMime;
  }
  throw ApiError.badRequest('Unsupported CV/Resume format. Allowed formats: PDF, DOC, DOCX');
}

export function buildPublicFileUrl(req: Request, relativeUrl: string): string {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const protocol = forwardedProto || req.protocol || 'http';
  const host = req.get('host');
  if (!host) {
    return relativeUrl;
  }
  return `${protocol}://${host}${relativeUrl}`;
}

export async function saveResumeBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): Promise<SavedResumeFile> {
  if (!isAllowedResumeFile(originalName, mimeType)) {
    throw ApiError.badRequest('Unsupported CV/Resume format. Allowed formats: PDF, DOC, DOCX');
  }

  if (buffer.length === 0) {
    throw ApiError.badRequest('Uploaded resume file is empty');
  }

  if (buffer.length > MAX_RESUME_SIZE_BYTES) {
    throw ApiError.badRequest('Resume file must be 10MB or smaller');
  }

  const ext = resolveExtension(originalName, mimeType);
  const canonicalMime = ALLOWED_EXTENSION_TO_MIME[ext] ?? 'application/pdf';
  const uniqueToken = crypto.randomBytes(6).toString('hex');
  const filename = `resume_${Date.now()}_${uniqueToken}${ext}`;

  await fs.mkdir(RESUME_STORAGE_DIR, { recursive: true });
  const destinationPath = path.join(RESUME_STORAGE_DIR, filename);
  await fs.writeFile(destinationPath, buffer);

  return {
    filename,
    originalName: path.basename(originalName).slice(0, 200),
    mimeType: canonicalMime,
    bytes: buffer.length,
    relativeUrl: `/api/v1/uploads/resumes/${filename}`,
  };
}

export async function resolveResumeFilePath(
  filename: string,
): Promise<{ absolutePath: string; contentType: string; filename: string } | null> {
  if (!SAFE_RESUME_FILENAME_REGEX.test(filename)) {
    return null;
  }

  const candidate = path.resolve(RESUME_STORAGE_DIR, filename);
  if (!candidate.startsWith(`${RESUME_STORAGE_DIR}${path.sep}`)) {
    return null;
  }

  try {
    const stat = await fs.stat(candidate);
    if (!stat.isFile()) {
      return null;
    }
  } catch {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = ALLOWED_EXTENSION_TO_MIME[ext] ?? 'application/octet-stream';

  return {
    absolutePath: candidate,
    contentType,
    filename,
  };
}

export async function deleteResumeFile(filename: string): Promise<boolean> {
  const resolved = await resolveResumeFilePath(filename);
  if (!resolved) {
    return false;
  }

  try {
    await fs.unlink(resolved.absolutePath);
    return true;
  } catch {
    return false;
  }
}
