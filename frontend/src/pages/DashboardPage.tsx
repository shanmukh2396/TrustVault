import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  FileText,
  FolderOpen,
  Share2,
  ShieldCheck,
  ShieldOff,
  Upload,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes, formatDateTime, getFileTypeLabel } from '@/lib/utils';
import { DashboardData } from '@/types';

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api
      .get<DashboardData>('/dashboard/stats')
      .then((res) => {
        if (mounted) setData(res.data);
      })
      .catch((err) => {
        if (mounted) setError(extractErrorMessage(err, 'Failed to load dashboard statistics.'));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const statCards = data
    ? [
        {
          label: 'Owned Documents',
          value: data.stats.totalOwnedDocuments,
          icon: FileText,
          iconClass: 'bg-brand-light text-brand-primary',
        },
        {
          label: 'Shared With Others',
          value: data.stats.documentsSharedWithOthers,
          icon: Share2,
          iconClass: 'bg-brand-light text-brand-primary',
        },
        {
          label: 'Shared With Me',
          value: data.stats.documentsSharedWithMe,
          icon: FolderOpen,
          iconClass: 'bg-brand-light text-brand-primary',
        },
        {
          label: 'Active Permissions',
          value: data.stats.activeSharingPermissions,
          icon: ShieldCheck,
          iconClass: 'bg-green-50 text-status-success',
        },
        {
          label: 'Revoked Shares',
          value: data.stats.revokedPermissions,
          icon: ShieldOff,
          iconClass: 'bg-red-50 text-status-error',
        },
      ]
    : [];

  return (
    <Layout
      title="Dashboard"
      subtitle="Overview of your private documents, active shares, and recent activity"
    >
      {error && (
        <Alert variant="danger" className="mb-6">
          {error}
        </Alert>
      )}

      {/* Action Strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5">
        <div>
          <h2 className="text-base font-semibold text-ink-primary">
            Your Documents. Securely Stored.
          </h2>
          <p className="mt-0.5 text-sm text-ink-secondary">
            Files remain private by default until you explicitly share them.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/upload">
            <Button>
              <Upload className="h-4 w-4" />
              <span>Upload Document</span>
            </Button>
          </Link>
          <Link to="/sharing">
            <Button variant="outline">
              <Share2 className="h-4 w-4" />
              <span>Manage Sharing</span>
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-xl border border-line bg-surface" />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* Stats */}
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {statCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Card key={card.label}>
                    <CardContent className="flex items-center justify-between p-5">
                      <div>
                        <p className="text-xs font-medium text-ink-secondary">{card.label}</p>
                        <p className="mt-1.5 text-2xl font-bold text-ink-primary">{card.value}</p>
                      </div>
                      <div className={`rounded-lg p-2.5 ${card.iconClass}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Recent Uploads */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle>Recent Uploads</CardTitle>
                    <CardDescription>Your latest stored documents</CardDescription>
                  </div>
                  <Link
                    to="/documents"
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    View all
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.recentUploads.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm text-ink-secondary">No documents uploaded yet.</p>
                      <Link to="/upload" className="mt-3 inline-block">
                        <Button size="sm" variant="secondary">
                          Upload your first file
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-line">
                      {data.recentUploads.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between py-3">
                          <div className="min-w-0 pr-3">
                            <Link
                              to={`/documents/${doc.id}`}
                              className="block truncate text-sm font-medium text-ink-primary hover:text-brand-primary"
                            >
                              {doc.title}
                            </Link>
                            <p className="truncate text-xs text-ink-secondary">
                              {doc.originalFilename} · {formatBytes(doc.fileSize)}
                            </p>
                          </div>
                          <Badge variant="neutral">
                            {getFileTypeLabel(doc.mimeType, doc.originalFilename)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Shared With Me */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle>Shared With Me</CardTitle>
                    <CardDescription>Documents shared with your account</CardDescription>
                  </div>
                  <Link
                    to="/shared"
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    View all
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.recentSharedWithMe.length === 0 ? (
                    <p className="py-8 text-center text-sm text-ink-secondary">
                      No active shared documents.
                    </p>
                  ) : (
                    <div className="divide-y divide-line">
                      {data.recentSharedWithMe.map((item) => (
                        <div key={item.shareId} className="flex items-center justify-between py-3">
                          <div className="min-w-0 pr-3">
                            <Link
                              to={`/documents/${item.document.id}`}
                              className="block truncate text-sm font-medium text-ink-primary hover:text-brand-primary"
                            >
                              {item.document.title}
                            </Link>
                            <p className="truncate text-xs text-ink-secondary">
                              From {item.owner.name} ({item.owner.email})
                            </p>
                          </div>
                          <Badge variant={item.permission === 'DOWNLOAD' ? 'teal' : 'default'}>
                            {item.permission}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card className="mt-6">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-brand-primary" />
                  <div>
                    <CardTitle>Recent Activity</CardTitle>
                    <CardDescription>Hash-chained audit events for your account</CardDescription>
                  </div>
                </div>
                <Link
                  to="/audit"
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  View Activity Logs
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentAuditEvents.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ink-secondary">
                    No activity recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-line">
                    {data.recentAuditEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-3">
                          <Badge
                            variant={
                              ev.action === 'ACCESS_DENIED' || ev.action === 'ACCESS_REVOKED'
                                ? 'danger'
                                : ev.action === 'DOCUMENT_SHARED'
                                  ? 'default'
                                  : 'neutral'
                            }
                          >
                            {ev.action}
                          </Badge>
                          <span className="text-sm text-ink-primary">
                            {ev.document?.title || ev.actor?.email || 'Account Event'}
                          </span>
                        </div>
                        <span className="text-xs text-ink-secondary">
                          {formatDateTime(ev.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )
      )}
    </Layout>
  );
}
