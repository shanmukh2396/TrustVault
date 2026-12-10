import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Eye,
  Filter,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { AuditAction, AuditLogEntry, AuditVerification, DocumentItem } from '@/types';

const AUDIT_ACTIONS: AuditAction[] = [
  'USER_REGISTERED',
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'DOCUMENT_UPLOADED',
  'DOCUMENT_VIEWED',
  'DOCUMENT_DOWNLOADED',
  'DOCUMENT_SHARED',
  'PERMISSION_CHANGED',
  'ACCESS_REVOKED',
  'ACCESS_DENIED',
  'DOCUMENT_DELETED',
  'PASSWORD_CHANGED',
];

export function AuditLogsPage() {
  const [searchParams] = useSearchParams();
  const initialDocId = searchParams.get('documentId') || '';

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [ownedDocs, setOwnedDocs] = useState<DocumentItem[]>([]);
  const [verification, setVerification] = useState<AuditVerification | null>(null);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('');
  const [docFilter, setDocFilter] = useState<string>(initialDocId);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (actionFilter) params.action = actionFilter;
      if (docFilter) params.documentId = docFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = new Date(`${startDate}T00:00:00Z`).toISOString();
      if (endDate) params.endDate = new Date(`${endDate}T23:59:59Z`).toISOString();

      const res = await api.get<{ logs: AuditLogEntry[] }>('/audit/my-documents', { params });
      setLogs(res.data.logs);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load activity logs.'));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, docFilter, search, startDate, endDate]);

  const runIntegrityVerification = useCallback(async () => {
    setVerifying(true);
    try {
      const res = await api.get<{ verification: AuditVerification }>('/audit/verify');
      setVerification(res.data.verification);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to verify hash-chain integrity.'));
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    api
      .get<{ documents: DocumentItem[] }>('/documents/owned')
      .then((res) => setOwnedDocs(res.data.documents))
      .catch(() => undefined);
    void runIntegrityVerification();
  }, [runIntegrityVerification]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  return (
    <Layout
      title="Activity Logs"
      subtitle="Append-only SHA-256 hash-chained audit records for your documents"
    >
      {/* Integrity Banner */}
      {verification && (
        <div
          className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
            verification.valid
              ? 'border-green-200 bg-green-50 text-green-950'
              : 'border-red-200 bg-red-50 text-red-950'
          }`}
        >
          <div className="flex items-start gap-3">
            {verification.valid ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-status-error" />
            )}
            <div>
              <h3 className="text-sm font-semibold">
                {verification.valid
                  ? `Hash Chain Integrity Verified (${verification.verifiedRecords}/${verification.totalRecords} records intact)`
                  : `INTEGRITY VIOLATION DETECTED at seq #${verification.brokenAtSeq}`}
              </h3>
              <p className="mt-0.5 text-xs opacity-85">
                {verification.valid
                  ? `Latest hash: ${verification.latestHash.slice(0, 24)}... · ${verification.checkpointNote}`
                  : verification.reason}
              </p>
            </div>
          </div>

          <Button
            variant={verification.valid ? 'outline' : 'destructive'}
            size="sm"
            onClick={runIntegrityVerification}
            disabled={verifying}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{verifying ? 'Verifying...' : 'Re-Verify Chain'}</span>
          </Button>
        </div>
      )}

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="h-4 w-4 text-brand-primary" />
            <span>Filter Activity</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-secondary" />
            <Input
              placeholder="Search actor, doc, metadata..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink-primary"
          >
            <option value="">All Actions</option>
            {AUDIT_ACTIONS.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
          <select
            value={docFilter}
            onChange={(e) => setDocFilter(e.target.value)}
            className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink-primary"
          >
            <option value="">All Owned Documents</option>
            {ownedDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <Input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* Audit Table (strictly read-only, zero edit/delete controls) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-primary" />
            <span>Immutable Activity Events</span>
          </CardTitle>
          <CardDescription>
            Activity logs are strictly append-only. Entries cannot be modified or deleted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-10 text-center text-sm text-ink-secondary">
              Loading activity events...
            </p>
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-secondary">
              No matching activity records found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                  <tr>
                    <th className="py-3 pr-3">Seq</th>
                    <th className="py-3 pr-3">Action</th>
                    <th className="py-3 pr-3">Actor</th>
                    <th className="py-3 pr-3">Document</th>
                    <th className="py-3 pr-3">Target User</th>
                    <th className="py-3 pr-3">Timestamp</th>
                    <th className="py-3 pr-3">Chain</th>
                    <th className="py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {logs.map((log) => (
                    <tr key={log.id} className="transition-colors hover:bg-canvas/70">
                      <td className="py-3 pr-3 font-mono text-xs text-ink-secondary">#{log.seq}</td>
                      <td className="py-3 pr-3">
                        <Badge
                          variant={
                            log.action === 'ACCESS_DENIED' || log.action === 'ACCESS_REVOKED'
                              ? 'danger'
                              : log.action === 'DOCUMENT_SHARED' ||
                                  log.action === 'PERMISSION_CHANGED'
                                ? 'default'
                                : 'neutral'
                          }
                        >
                          {log.action}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-ink-primary">
                          {log.actor?.name || 'Unknown'}
                        </div>
                        <div className="text-xs text-ink-secondary">{log.actor?.email || '—'}</div>
                      </td>
                      <td className="py-3 pr-3 text-ink-primary">
                        {log.document?.title || '—'}
                      </td>
                      <td className="py-3 pr-3 text-ink-secondary">
                        {log.targetUser?.email || '—'}
                      </td>
                      <td className="py-3 pr-3 text-xs text-ink-secondary">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="py-3 pr-3">
                        {verification?.valid ? (
                          <Badge variant="success">Verified</Badge>
                        ) : (
                          <Badge variant="danger">Tamper Alert</Badge>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedLog(log)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Inspect</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Event Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl border border-line bg-surface p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-lg font-bold text-ink-primary">
                  Activity Event #{selectedLog.seq}
                </h3>
                <p className="text-xs text-ink-secondary">{selectedLog.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1 text-ink-secondary hover:bg-canvas hover:text-ink-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <span className="text-xs font-semibold uppercase text-ink-secondary">Action:</span>{' '}
                <Badge>{selectedLog.action}</Badge>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase text-ink-secondary">
                  Timestamp (UTC):
                </span>{' '}
                <span className="font-mono text-xs text-ink-primary">{selectedLog.timestamp}</span>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase text-ink-secondary">
                  Previous Hash:
                </span>
                <div className="mt-1 break-all rounded-lg border border-line bg-canvas p-2.5 font-mono text-xs text-ink-secondary">
                  {selectedLog.previousHash}
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase text-ink-secondary">
                  Current Hash:
                </span>
                <div className="mt-1 break-all rounded-lg border border-line bg-canvas p-2.5 font-mono text-xs text-ink-secondary">
                  {selectedLog.currentHash}
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase text-ink-secondary">
                  Metadata:
                </span>
                <pre className="mt-1 overflow-auto rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink-primary">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
