import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes, formatDateTime, getFileTypeLabel } from '@/lib/utils';
import { AdminDocumentItem, AdminUserItem, AuditLogEntry, AuditVerification } from '@/types';

export function AdminDashboardPage() {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [documents, setDocuments] = useState<AdminDocumentItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [deniedCount, setDeniedCount] = useState(0);
  const [verification, setVerification] = useState<AuditVerification | null>(null);
  const [activeTab, setActiveTab] = useState<'users' | 'documents' | 'audit'>('audit');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, docsRes, auditRes, verifyRes] = await Promise.all([
        api.get<{ users: AdminUserItem[] }>('/admin/users'),
        api.get<{ documents: AdminDocumentItem[] }>('/admin/documents'),
        api.get<{ logs: AuditLogEntry[]; deniedAttemptsCount: number }>('/admin/audit'),
        api.get<{ verification: AuditVerification }>('/audit/verify'),
      ]);
      setUsers(usersRes.data.users);
      setDocuments(docsRes.data.documents);
      setAuditLogs(auditRes.data.logs);
      setDeniedCount(auditRes.data.deniedAttemptsCount);
      setVerification(verifyRes.data.verification);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin telemetry.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const verifyOnly = async () => {
    try {
      const res = await api.get<{ verification: AuditVerification }>('/audit/verify');
      setVerification(res.data.verification);
    } catch (err) {
      setError(extractErrorMessage(err, 'Audit verification failed.'));
    }
  };

  return (
    <Layout
      title="Admin Console"
      subtitle="Scoped administrative oversight — all admin actions are audited; impersonation is disabled"
    >
      {error && (
        <Alert variant="danger" className="mb-6">
          {error}
        </Alert>
      )}

      {verification && (
        <div
          className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
            verification.valid
              ? 'border-green-200 bg-green-50 text-green-950'
              : 'border-red-200 bg-red-50 text-red-950'
          }`}
        >
          <div className="flex items-center gap-3">
            {verification.valid ? (
              <CheckCircle2 className="h-5 w-5 text-status-success" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-status-error" />
            )}
            <div>
              <div className="text-sm font-semibold">
                {verification.valid
                  ? `Global Audit Chain Verified (${verification.verifiedRecords}/${verification.totalRecords})`
                  : `TAMPER DETECTED at seq #${verification.brokenAtSeq}`}
              </div>
              <div className="text-xs opacity-85">{verification.checkpointNote}</div>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={verifyOnly}>
            <ShieldCheck className="h-4 w-4" />
            <span>Verify Chain</span>
          </Button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">Registered Users</p>
              <p className="mt-1 text-2xl font-bold text-ink-primary">{users.length}</p>
            </div>
            <Users className="h-5 w-5 text-brand-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">Stored Documents</p>
              <p className="mt-1 text-2xl font-bold text-ink-primary">{documents.length}</p>
            </div>
            <FileText className="h-5 w-5 text-brand-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">Audit Records</p>
              <p className="mt-1 text-2xl font-bold text-ink-primary">
                {verification?.totalRecords ?? auditLogs.length}
              </p>
            </div>
            <Activity className="h-5 w-5 text-brand-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">Denied Attempts</p>
              <p className="mt-1 text-2xl font-bold text-status-error">{deniedCount}</p>
            </div>
            <ShieldAlert className="h-5 w-5 text-status-error" />
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          variant={activeTab === 'audit' ? 'default' : 'outline'}
          onClick={() => setActiveTab('audit')}
        >
          Activity Events
        </Button>
        <Button
          variant={activeTab === 'documents' ? 'default' : 'outline'}
          onClick={() => setActiveTab('documents')}
        >
          Documents & Sharing
        </Button>
        <Button
          variant={activeTab === 'users' ? 'default' : 'outline'}
          onClick={() => setActiveTab('users')}
        >
          Registered Users
        </Button>
      </div>

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-secondary">
            Loading administrative console...
          </CardContent>
        </Card>
      ) : activeTab === 'users' ? (
        <Card>
          <CardHeader>
            <CardTitle>Registered Users</CardTitle>
            <CardDescription>Admins cannot impersonate users or read private files.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="py-2.5 pr-3">Name</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5 pr-3">Owned Docs</th>
                  <th className="py-2.5 pr-3">Shares Granted</th>
                  <th className="py-2.5">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3 font-medium text-ink-primary">{u.name}</td>
                    <td className="py-3 pr-3 text-ink-secondary">{u.email}</td>
                    <td className="py-3 pr-3">
                      <Badge variant={u.role === 'ADMIN' ? 'teal' : 'default'}>{u.role}</Badge>
                    </td>
                    <td className="py-3 pr-3">{u.counts.ownedDocuments}</td>
                    <td className="py-3 pr-3">{u.counts.grantedShares}</td>
                    <td className="py-3 text-xs text-ink-secondary">
                      {formatDateTime(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : activeTab === 'documents' ? (
        <Card>
          <CardHeader>
            <CardTitle>Document Metadata & Sharing Monitor</CardTitle>
            <CardDescription>Metadata visibility only — file contents remain private.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="py-2.5 pr-3">Title</th>
                  <th className="py-2.5 pr-3">Owner</th>
                  <th className="py-2.5 pr-3">Format / Size</th>
                  <th className="py-2.5 pr-3">Shares</th>
                  <th className="py-2.5">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {documents.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-ink-primary">{d.title}</div>
                      <div className="text-xs text-ink-secondary">{d.originalFilename}</div>
                    </td>
                    <td className="py-3 pr-3 text-xs text-ink-secondary">{d.owner.email}</td>
                    <td className="py-3 pr-3 text-xs text-ink-secondary">
                      {getFileTypeLabel(d.mimeType, d.originalFilename)} · {formatBytes(d.fileSize)}
                    </td>
                    <td className="py-3 pr-3">
                      {d.shares.length === 0 ? (
                        <Badge variant="neutral">Private</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {d.shares.map((s) => (
                            <Badge key={s.id} variant={s.active ? 'default' : 'danger'}>
                              {s.recipient.email} ({s.permission}
                              {s.active ? '' : ' - REVOKED'})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-xs text-ink-secondary">
                      {formatDateTime(d.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Global Security Audit Events</CardTitle>
            <CardDescription>
              Read-only view of system-wide authentication, access, sharing, and denied attempts.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="py-2.5 pr-3">Seq</th>
                  <th className="py-2.5 pr-3">Action</th>
                  <th className="py-2.5 pr-3">Actor</th>
                  <th className="py-2.5 pr-3">Document</th>
                  <th className="py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 pr-3 font-mono text-xs text-ink-secondary">#{log.seq}</td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          log.action === 'ACCESS_DENIED' ||
                          log.action === 'LOGIN_FAILED' ||
                          log.action === 'ACCESS_REVOKED'
                            ? 'danger'
                            : log.action === 'ADMIN_ACTION'
                              ? 'default'
                              : 'neutral'
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3 text-xs text-ink-secondary">
                      {log.actor?.email || 'Anonymous'}
                    </td>
                    <td className="py-3 pr-3 text-xs text-ink-primary">
                      {log.document?.title || '—'}
                    </td>
                    <td className="py-3 text-xs text-ink-secondary">
                      {formatDateTime(log.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </Layout>
  );
}
