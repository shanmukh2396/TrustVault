import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Search,
  Share2,
  ShieldBan,
  UserPlus,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { DocumentItem, SharePermission, ShareRecord } from '@/types';

interface UserSearchHit {
  id: string;
  name: string;
  email: string;
}

export function ManageSharingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [ownedDocs, setOwnedDocs] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(id || '');
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [emailQuery, setEmailQuery] = useState('');
  const [searchHits, setSearchHits] = useState<UserSearchHit[]>([]);
  const [selectedEmail, setSelectedEmail] = useState('');
  const [permission, setPermission] = useState<SharePermission>('VIEW');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      setSelectedDocId(id);
    }
  }, [id]);

  useEffect(() => {
    api
      .get<{ documents: DocumentItem[] }>('/documents/owned')
      .then((res) => {
        setOwnedDocs(res.data.documents);
        if (!id && res.data.documents.length > 0) {
          setSelectedDocId((prev) => prev || res.data.documents[0].id);
        }
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load your documents.')))
      .finally(() => setLoading(false));
  }, [id]);

  const loadShares = useCallback(async (docId: string) => {
    if (!docId) return;
    setError(null);
    try {
      const res = await api.get<{ shares: ShareRecord[] }>(`/documents/${docId}/shares`);
      setShares(res.data.shares);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sharing permissions.'));
    }
  }, []);

  useEffect(() => {
    if (selectedDocId) {
      void loadShares(selectedDocId);
    }
  }, [selectedDocId, loadShares]);

  useEffect(() => {
    const q = emailQuery.trim();
    if (q.length < 3) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get<{ users: UserSearchHit[] }>('/users/search', { params: { email: q } })
        .then((res) => setSearchHits(res.data.users))
        .catch(() => setSearchHits([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [emailQuery]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) return;
    const recipientEmail = (selectedEmail || emailQuery).trim();
    if (!recipientEmail) {
      setError('Please enter or select a recipient email address.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await api.post(`/documents/${selectedDocId}/share`, {
        recipientEmail,
        permission,
      });
      setSuccess(`Granted ${permission} access to ${recipientEmail}.`);
      setEmailQuery('');
      setSelectedEmail('');
      setSearchHits([]);
      await loadShares(selectedDocId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to share document.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (shareId: string, newPerm: SharePermission) => {
    if (!selectedDocId) return;
    setError(null);
    setSuccess(null);
    try {
      await api.patch(`/documents/${selectedDocId}/shares/${shareId}`, {
        permission: newPerm,
      });
      setSuccess(`Updated permission to ${newPerm}.`);
      await loadShares(selectedDocId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update permission.'));
    }
  };

  const handleRevoke = async (share: ShareRecord) => {
    if (!selectedDocId) return;
    setError(null);
    setSuccess(null);
    try {
      await api.delete(`/documents/${selectedDocId}/shares/${share.id}`);
      setSuccess(`Access immediately revoked for ${share.recipient.email}.`);
      await loadShares(selectedDocId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to revoke access.'));
    }
  };

  const selectedDoc = ownedDocs.find((d) => d.id === selectedDocId);

  return (
    <Layout
      title="Manage Sharing & Permissions"
      subtitle="Grant View or Download permissions and revoke access immediately"
    >
      {id && (
        <div className="mb-4">
          <Link
            to={`/documents/${id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Document Viewer
          </Link>
        </div>
      )}

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" className="mb-4">
          {success}
        </Alert>
      )}

      {!loading && ownedDocs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-slate-600">
              Upload a document first before configuring sharing permissions.
            </p>
            <Link to="/upload" className="mt-4 inline-block">
              <Button>Upload Document</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Document Selector */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Share2 className="h-5 w-5 text-violet-600" />
                Target Document
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-4">
              <select
                value={selectedDocId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedDocId(nextId);
                  if (id) navigate(`/documents/${nextId}/sharing`);
                }}
                className="h-10 min-w-[260px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ownedDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.originalFilename})
                  </option>
                ))}
              </select>
              {selectedDoc && (
                <Link to={`/documents/${selectedDoc.id}`}>
                  <Button variant="outline">Open Viewer</Button>
                </Link>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Grant Form */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-blue-600" />
                  Grant Access
                </CardTitle>
                <CardDescription>
                  Search registered users by email and assign least-privilege access.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGrant} className="space-y-4">
                  <div className="relative">
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Recipient Email
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        value={selectedEmail || emailQuery}
                        onChange={(e) => {
                          setSelectedEmail('');
                          setEmailQuery(e.target.value);
                        }}
                        placeholder="Search user email (min 3 chars)..."
                        className="pl-9"
                      />
                    </div>
                    {searchHits.length > 0 && !selectedEmail && (
                      <div className="mt-1 max-h-44 overflow-auto rounded-lg border border-slate-200 bg-white shadow-md">
                        {searchHits.map((hit) => (
                          <button
                            key={hit.id}
                            type="button"
                            onClick={() => {
                              setSelectedEmail(hit.email);
                              setEmailQuery(hit.email);
                              setSearchHits([]);
                            }}
                            className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-blue-50"
                          >
                            <span className="font-medium text-slate-900">{hit.name}</span>
                            <span className="text-xs text-slate-500">{hit.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Permission Level
                    </label>
                    <select
                      value={permission}
                      onChange={(e) => setPermission(e.target.value as SharePermission)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="VIEW">VIEW — Preview only (download blocked)</option>
                      <option value="DOWNLOAD">DOWNLOAD — Preview & download original</option>
                    </select>
                  </div>

                  <Button type="submit" className="w-full" disabled={submitting || !selectedDocId}>
                    <Share2 className="h-4 w-4" />
                    {submitting ? 'Granting Access...' : 'Share Document'}
                  </Button>
                </form>

                <Alert variant="warning" className="mt-5 text-xs">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Revoking access immediately blocks all future server view & download requests.
                      Copies already downloaded locally cannot be remotely recalled.
                    </span>
                  </div>
                </Alert>
              </CardContent>
            </Card>

            {/* Recipients Table */}
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Existing Recipients & Revocation</CardTitle>
                <CardDescription>
                  Changes take effect immediately in MongoDB for every subsequent API request.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {shares.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    This document is strictly private. No shares have been created.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 pr-3">Recipient</th>
                          <th className="py-2.5 pr-3">Permission</th>
                          <th className="py-2.5 pr-3">Status</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {shares.map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 pr-3">
                              <div className="font-medium text-slate-900">{s.recipient.name}</div>
                              <div className="text-xs text-slate-500">{s.recipient.email}</div>
                              <div className="text-[11px] text-slate-400">
                                Shared {formatDateTime(s.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              {s.active ? (
                                <select
                                  value={s.permission}
                                  onChange={(e) =>
                                    handlePermissionChange(s.id, e.target.value as SharePermission)
                                  }
                                  className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                                >
                                  <option value="VIEW">VIEW</option>
                                  <option value="DOWNLOAD">DOWNLOAD</option>
                                </select>
                              ) : (
                                <Badge variant="neutral">{s.permission}</Badge>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              {s.active ? (
                                <Badge variant="success">Active</Badge>
                              ) : (
                                <div>
                                  <Badge variant="danger">Revoked</Badge>
                                  {s.revokedAt && (
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      {formatDateTime(s.revokedAt)}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              {s.active ? (
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => handleRevoke(s)}
                                >
                                  <ShieldBan className="h-3.5 w-3.5" />
                                  Revoke
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">Revoked</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </Layout>
  );
}
