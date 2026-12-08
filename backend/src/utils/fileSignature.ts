import path from 'path';
import AdmZip from 'adm-zip';

export interface ValidatedFileInfo {
  extension: string;
  canonicalMimeType: string;
  sanitizedOriginalName: string;
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.xls',
  '.xlsx',
  '.png',
  '.jpg',
  '.jpeg',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const EXTENSION_DECLARED_MIMES: Record<string, Set<string>> = {
  '.pdf': new Set(['application/pdf', 'application/x-pdf']),
  '.doc': new Set(['application/msword', 'application/octet-stream']),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ]),
  '.txt': new Set(['text/plain', 'text/plain; charset=utf-8', 'application/octet-stream']),
  '.xls': new Set(['application/vnd.ms-excel', 'application/octet-stream']),
  '.xlsx': new Set([
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
  ]),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg', 'image/jpg']),
  '.jpeg': new Set(['image/jpeg', 'image/jpg']),
};

/**
 * Sanitizes a user-supplied filename for safe display and Content-Disposition headers.
 */
export function sanitizeFilename(originalName: string): string {
  const base = path.basename(originalName || 'document');
  const cleaned = base
    .replace(/[\r\n\0"\\/<>:|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : 'document';
}

function startsWithBytes(buf: Buffer, bytes: number[]): boolean {
  if (buf.length < bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 1) {
    if (buf[i] !== bytes[i]) return false;
  }
  return true;
}

function isValidUtf8Text(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  // Reject NUL bytes (binary indicator) and unexpected control characters
  for (let i = 0; i < buf.length; i += 1) {
    const b = buf[i];
    if (b === 0x00) return false;
    if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) {
      return false;
    }
  }
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(buf);
    return true;
  } catch {
    return false;
  }
}

function validateOoxmlContainer(buf: Buffer, requiredPrefix: 'word/' | 'xl/'): boolean {
  // PK\x03\x04 local file header signature
  if (!startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04])) {
    return false;
  }
  try {
    const zip = new AdmZip(buf);
    const entryNames = zip.getEntries().map((e) => e.entryName);
    const hasContentTypes = entryNames.includes('[Content_Types].xml');
    const hasTargetFolder = entryNames.some((name) => name.startsWith(requiredPrefix));
    return hasContentTypes && hasTargetFolder;
  } catch {
    return false;
  }
}

/**
 * Validates uploaded file buffer using magic bytes / structural signatures,
 * filename extension, and client-supplied MIME consistency.
 * Never trusts extension or Content-Type alone.
 */
export function validateUploadedFile(
  buffer: Buffer,
  originalName: string,
  declaredMimeType: string
): ValidatedFileInfo {
  if (!buffer || buffer.length === 0) {
    throw new FileValidationError('Uploaded file is empty.');
  }

  const sanitizedOriginalName = sanitizeFilename(originalName);
  const ext = path.extname(sanitizedOriginalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new FileValidationError(
      `Unsupported file extension "${ext || 'none'}". Allowed: PDF, DOC, DOCX, TXT, XLS, XLSX, PNG, JPG, JPEG.`
    );
  }

  const normalizedDeclaredMime = (declaredMimeType || '').toLowerCase().split(';')[0].trim();
  const allowedMimes = EXTENSION_DECLARED_MIMES[ext];
  if (normalizedDeclaredMime && !allowedMimes.has(normalizedDeclaredMime)) {
    throw new FileValidationError(
      `Declared MIME type "${normalizedDeclaredMime}" does not match file extension "${ext}".`
    );
  }

  let signatureValid = false;

  switch (ext) {
    case '.pdf':
      // %PDF-
      signatureValid = startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d]);
      break;
    case '.png':
      // \x89PNG\r\n\x1a\n
      signatureValid = startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      break;
    case '.jpg':
    case '.jpeg':
      // \xFF\xD8\xFF
      signatureValid = startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
      break;
    case '.doc':
    case '.xls':
      // OLE2 Compound File Binary Format: D0 CF 11 E0 A1 B1 1A E1
      signatureValid = startsWithBytes(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
      break;
    case '.docx':
      signatureValid = validateOoxmlContainer(buffer, 'word/');
      break;
    case '.xlsx':
      signatureValid = validateOoxmlContainer(buffer, 'xl/');
      break;
    case '.txt':
      signatureValid = isValidUtf8Text(buffer);
      break;
    default:
      signatureValid = false;
  }

  if (!signatureValid) {
    throw new FileValidationError(
      `File content signature does not match expected format for "${ext}". Possible MIME or extension spoofing detected.`
    );
  }

  return {
    extension: ext,
    canonicalMimeType: EXTENSION_MIME_MAP[ext],
    sanitizedOriginalName,
  };
}

export class FileValidationError extends Error {
  public readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'FileValidationError';
  }
}
