import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  FileLock2,
  FolderKey,
  Share2,
  ShieldBan,
  ShieldCheck,
  UploadCloud,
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
          label: 'Total Owned Documents',
          value: data.stats.totalOwnedDocuments,
          icon: FileLock2,
          color: 'text-blue-600 bg-blue-50',
        },
        {
          label: 'Shared With Others',
          value: data.stats.documentsSharedWithOthers,
          icon: Share2,
          color: 'text-violet-600 bg-violet-50',
        },
        {
          label: 'Shared With Me',
          value: data.stats.documentsSharedWithMe,
          icon: FolderKey,
          color: 'text-emerald-600 bg-emerald-50',
        },
        {
          label: 'Active Permissions',
          value: data.stats.activeSharingPermissions,
          icon: ShieldCheck,
          color: 'text-sky-600 bg-sky-50',
        },
        {
          label: 'Revoked Permissions',
          value: data.stats.revokedPermissions,
          icon: ShieldBan,
          color: 'text-rose-600 bg-rose-50',
        },
      ]
    : [];

  return (
    <Layout
      title="Security Dashboard"
      subtitle="Live database overview of your vault documents, active shares, and audit trail"
    >
      {error && (
        <Alert variant="danger" className="mb-6">
          {error}
        </Alert>
      )}

      {/* Quick Actions */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-navy-900 p-5 text-white shadow-sm">
        <div>
          <h2 className="text-base font-semibold sm:text-lg">
            Your Documents. Your Control. Your Security.
          </h2>
          <p className="text-xs text-slate-300 sm:text-sm">
            All files default to private access until you explicitly grant a permission.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/upload">
            <Button>
              <UploadCloud className="h-4 w-4" />
              Quick Upload
            </Button>
          </Link>
          <Link to="/sharing">
            <Button variant="violet">
              <Share2 className="h-4 w-4" />
              Quick Share
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl bg-white p-5 shadow-sm" />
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
                        <p className="text-xs font-medium text-slate-500">{card.label}</p>
                        <p className="mt-1.5 text-2xl font-bold text-slate-900">{card.value}</p>
                      </div>
                      <div className={`rounded-xl p-2.5 ${card.color}`}>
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
                    <CardDescription>Your latest confidential files</CardDescription>
                  </div>
                  <Link to="/documents" className="text-xs font-semibold text-blue-600 hover:underline">
                    View all
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.recentUploads.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No documents uploaded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data.recentUploads.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between py-3">
                          <div className="min-w-0 pr-3">
                            <Link
                              to={`/documents/${doc.id}`}
                              className="block truncate text-sm font-medium text-slate-900 hover:text-blue-600"
                            >
                              {doc.title}
                            </Link>
                            <p className="truncate text-xs text-slate-500">
                              {doc.originalFilename} · {formatBytes(doc.fileSize)}
                            </p>
                          </div>
                          <Badge>{getFileTypeLabel(doc.mimeType, doc.originalFilename)}</Badge>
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
                    <CardDescription>Active documents you can access</CardDescription>
                  </div>
                  <Link to="/shared" className="text-xs font-semibold text-blue-600 hover:underline">
                    View all
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.recentSharedWithMe.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No active shared documents.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data.recentSharedWithMe.map((item) => (
                        <div key={item.shareId} className="flex items-center justify-between py-3">
                          <div className="min-w-0 pr-3">
                            <Link
                              to={`/documents/${item.document.id}`}
                              className="block truncate text-sm font-medium text-slate-900 hover:text-blue-600"
                            >
                              {item.document.title}
                            </Link>
                            <p className="truncate text-xs text-slate-500">
                              From {item.owner.name} ({item.owner.email})
                            </p>
                          </div>
                          <Badge variant={item.permission === 'DOWNLOAD' ? 'violet' : 'default'}>
                            {item.permission}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Audit Events */}
            <Card className="mt-6">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-blue-600" />
                  <div>
                    <CardTitle>Recent Security Activity</CardTitle>
                    <CardDescription>Immutable hash-chained audit events</CardDescription>
                  </div>
                </div>
                <Link to="/audit" className="text-xs font-semibold text-blue-600 hover:underline">
                  Full Audit Log
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentAuditEvents.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">No audit events recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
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
                                  ? 'violet'
                                  : 'default'
                            }
                          >
                            {ev.action}
                          </Badge>
                          <span className="text-sm text-slate-700">
                            {ev.document?.title || ev.actor?.email || 'Account Event'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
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
