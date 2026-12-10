export type UserRole = 'USER' | 'ADMIN';
export type SharePermission = 'VIEW' | 'DOWNLOAD';
export type AccessLevel = 'OWNER' | SharePermission;

export type AuditAction =
  | 'USER_REGISTERED'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'DOCUMENT_UPLOADED'
  | 'DOCUMENT_VIEWED'
  | 'DOCUMENT_DOWNLOADED'
  | 'DOCUMENT_SHARED'
  | 'PERMISSION_CHANGED'
  | 'ACCESS_REVOKED'
  | 'ACCESS_DENIED'
  | 'DOCUMENT_DELETED'
  | 'PASSWORD_CHANGED'
  | 'ADMIN_ACTION';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  ownerId: string;
  title: string;
  description: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  createdAt: string;
  updatedAt: string;
  activeRecipientCount?: number;
  revokedRecipientCount?: number;
  sharingStatus?: 'SHARED' | 'PRIVATE';
  accessLevel?: AccessLevel;
  owner?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface SharedDocumentItem {
  shareId: string;
  permission: SharePermission;
  sharedAt: string;
  updatedAt: string;
  status: 'ACTIVE';
  owner: {
    id: string;
    name: string;
    email: string;
  };
  document: DocumentItem;
}

export interface ShareRecord {
  id: string;
  documentId: string;
  ownerId: string;
  recipientId: string;
  recipient: {
    id: string;
    name: string;
    email: string;
  };
  permission: SharePermission;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
  active: boolean;
}

export interface AuditLogEntry {
  id: string;
  seq: string;
  actorId: string | null;
  actor: { id: string | null; name: string; email: string } | null;
  action: AuditAction;
  documentId: string | null;
  document: { id: string | null; title: string; originalFilename: string } | null;
  targetUserId: string | null;
  targetUser: { id: string | null; name: string; email: string } | null;
  timestamp: string;
  metadata: Record<string, unknown>;
  previousHash: string;
  currentHash: string;
}

export interface AuditVerification {
  valid: boolean;
  totalRecords: number;
  verifiedRecords: number;
  genesisHash: string;
  latestHash: string;
  brokenAtId: string | null;
  brokenAtSeq: string | null;
  reason: string | null;
  checkpointVerified: boolean | null;
  checkpointNote: string;
  verifiedAt: string;
}

export interface DashboardData {
  stats: {
    totalOwnedDocuments: number;
    documentsSharedWithOthers: number;
    documentsSharedWithMe: number;
    activeSharingPermissions: number;
    revokedPermissions: number;
  };
  recentUploads: Array<{
    id: string;
    title: string;
    originalFilename: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
  }>;
  recentSharedWithMe: Array<{
    shareId: string;
    permission: SharePermission;
    sharedAt: string;
    owner: { id: string; name: string; email: string };
    document: {
      id: string;
      title: string;
      originalFilename: string;
      mimeType: string;
      fileSize: number;
      createdAt: string;
    };
  }>;
  recentAuditEvents: AuditLogEntry[];
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  counts: {
    ownedDocuments: number;
    grantedShares: number;
    receivedShares: number;
  };
}

export interface AdminDocumentItem {
  id: string;
  ownerId: string;
  owner: { id: string; name: string; email: string };
  title: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  createdAt: string;
  updatedAt: string;
  shares: Array<{
    id: string;
    permission: SharePermission;
    recipient: { id: string; name: string; email: string };
    createdAt: string;
    revokedAt: string | null;
    active: boolean;
  }>;
}
