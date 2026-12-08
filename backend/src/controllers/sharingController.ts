import { NextFunction, Request, Response } from 'express';
import {
  listDocumentShares,
  revokeShareAccess,
  searchUsersByEmail,
  shareDocument,
  updateSharePermission,
} from '../services/sharingService';
import {
  createShareSchema,
  objectIdParamSchema,
  shareParamsSchema,
  updateShareSchema,
  userSearchQuerySchema,
} from '../validators/schemas';

function getRequestMeta(req: Request) {
  return {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  };
}

export async function searchRecipients(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = userSearchQuerySchema.parse(req.query);
    const users = await searchUsersByEmail(req.user!.id, email);
    res.status(200).json({ users });
  } catch (err) {
    next(err);
  }
}

export async function createShare(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const body = createShareSchema.parse(req.body);
    const share = await shareDocument({
      actor: req.user!,
      documentId: id,
      recipientEmail: body.recipientEmail,
      permission: body.permission,
      meta: getRequestMeta(req),
    });

    res.status(201).json({ share });
  } catch (err) {
    next(err);
  }
}

export async function getShares(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const shares = await listDocumentShares(req.user!, id, getRequestMeta(req));
    res.status(200).json({ shares });
  } catch (err) {
    next(err);
  }
}

export async function patchShare(req: Request, res: Response, next: NextFunction) {
  try {
    const { id, shareId } = shareParamsSchema.parse(req.params);
    const body = updateShareSchema.parse(req.body);
    const share = await updateSharePermission({
      actor: req.user!,
      documentId: id,
      shareId,
      permission: body.permission,
      meta: getRequestMeta(req),
    });

    res.status(200).json({ share });
  } catch (err) {
    next(err);
  }
}

export async function deleteShare(req: Request, res: Response, next: NextFunction) {
  try {
    const { id, shareId } = shareParamsSchema.parse(req.params);
    const share = await revokeShareAccess({
      actor: req.user!,
      documentId: id,
      shareId,
      meta: getRequestMeta(req),
    });

    res.status(200).json({ share });
  } catch (err) {
    next(err);
  }
}
