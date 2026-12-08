import { NextFunction, Request, Response } from 'express';
import { getUserDashboardStats } from '../services/dashboardService';
import {
  deleteDocument,
  getDocumentDetails,
  listOwnedDocuments,
  listSharedWithMe,
  ServiceError,
  streamDocumentForDownload,
  streamDocumentForView,
  uploadDocument,
} from '../services/documentService';
import { objectIdParamSchema, uploadDocumentBodySchema } from '../validators/schemas';

function getRequestMeta(req: Request) {
  return {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  };
}

export async function upload(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      throw new ServiceError('No file provided.', 400);
    }
    const body = uploadDocumentBodySchema.parse(req.body);
    const document = await uploadDocument({
      user: req.user!,
      title: body.title,
      description: body.description,
      file: req.file,
      meta: getRequestMeta(req),
    });

    res.status(201).json({ document });
  } catch (err) {
    next(err);
  }
}

export async function listOwned(req: Request, res: Response, next: NextFunction) {
  try {
    const documents = await listOwnedDocuments(req.user!.id);
    res.status(200).json({ documents });
  } catch (err) {
    next(err);
  }
}

export async function listShared(req: Request, res: Response, next: NextFunction) {
  try {
    const sharedDocuments = await listSharedWithMe(req.user!.id);
    res.status(200).json({ sharedDocuments });
  } catch (err) {
    next(err);
  }
}

export async function getDetails(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const document = await getDocumentDetails(req.user!, id, getRequestMeta(req));
    res.status(200).json({ document });
  } catch (err) {
    next(err);
  }
}

export async function viewDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const result = await streamDocumentForView(req.user!, id, getRequestMeta(req));

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${result.originalFilename}"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.status(200).send(result.buffer);
  } catch (err) {
    next(err);
  }
}

export async function downloadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const result = await streamDocumentForDownload(req.user!, id, getRequestMeta(req));

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.originalFilename}"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(result.buffer);
  } catch (err) {
    next(err);
  }
}

export async function removeDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const result = await deleteDocument(req.user!, id, getRequestMeta(req));
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function dashboardStats(req: Request, res: Response, next: NextFunction) {
  try {
    const dashboard = await getUserDashboardStats(req.user!.id);
    res.status(200).json(dashboard);
  } catch (err) {
    next(err);
  }
}
