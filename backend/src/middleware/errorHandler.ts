import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AuthError } from '../services/authService';
import { ServiceError } from '../services/documentService';
import { FileValidationError } from '../utils/fileSignature';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: `File exceeds maximum allowed size of ${Math.round(env.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`,
      });
      return;
    }
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }

  if (err instanceof FileValidationError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof AuthError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof ServiceError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  // Handle MongoDB duplicate key error safely without leaking index/collection names
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    res.status(409).json({ error: 'Resource conflict: record already exists.' });
    return;
  }

  // Never leak stack traces or internal database errors to clients
  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }
  res.status(500).json({ error: 'An unexpected internal error occurred.' });
}
