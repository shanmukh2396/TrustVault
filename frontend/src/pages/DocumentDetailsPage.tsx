import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Download,
  Eye,
  FileText,
  Lock,
  Share2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes, formatDateTime, getFileTypeLabel } from '@/lib/utils';
import { DocumentItem } from '@/types';

export function DocumentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    let createdUrl: string | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const metaRes = await api.get<{ document: DocumentItem }>(`/documents/${id}`);
        if (!active) return;
        const loadedDoc = metaRes.data.document;
        setDoc(loadedDoc);

        setPreviewLoading(true);
        const viewRes = await api.get(`/documents/${id}/view`, { responseType: 'blob' });
        if (!active) return;
        const blob = viewRes.data as Blob;

        if (loadedDoc.mimeType.startsWith('text/plain')) {
          const text = await blob.text();
          if (active) setTextContent(text);
        } else if (
          loadedDoc.mimeType.includes('pdf') ||
          loadedDoc.mimeType.startsWith('image/')
        ) {
          createdUrl = URL.createObjectURL(blob);
          if (active) setPreviewUrl(createdUrl);
        }
      } catch (err) {
        if (active) {
          setError(extractErrorMessage(err, 'Access denied or document unavailable.'));
        }
      } finally {
        if (active) {
          setLoading(false);
          setPreviewLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [id]);

  const canDownload = doc?.accessLevel === 'OWNER' || doc?.accessLevel === 'DOWNLOAD';
  const isOwner = doc?.accessLevel === 'OWNER';

  const handleDownload = async () => {
    if (!doc) return;
    setError(null);
    try {
      const res = await api.get(`/documents/${doc.id}/download`, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(res.data as Blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = doc.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractErrorMessage(err, 'Download denied by server policy.'));
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    if (!window.confirm(`Permanently delete "${doc.title}"?`)) return;
    try {
      await api.delete(`/documents/${doc.id}`);
      navigate('/documents');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    }
  };

  return (
    <Layout
      title={doc?.title || 'Document Preview'}
      subtitle="Authenticated server-streamed preview — no public document URLs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isOwner ? '/documents' : '/shared'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {isOwner ? 'My Documents' : 'Shared With Me'}</span>
        </Link>

        {doc && (
          <div className="flex flex-wrap items-center gap-2">
            {canDownload && (
              <Button onClick={handleDownload}>
                <Download className="h-4 w-4" />
                <span>Download Original</span>
              </Button>
            )}
            {isOwner && (
              <>
                <Link to={`/documents/${doc.id}/sharing`}>
                  <Button variant="secondary">
                    <Share2 className="h-4 w-4" />
                    <span>Manage Sharing</span>
                  </Button>
                </Link>
                <Link to={`/audit?documentId=${doc.id}`}>
                  <Button variant="outline">
                    <Activity className="h-4 w-4" />
                    <span>Activity Logs</span>
                  </Button>
                </Link>
                <Button variant="destructive" onClick={handleDelete}>
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {error && (
        <Alert variant="danger" className="mb-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        </Alert>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-ink-secondary">
            Verifying authorization and loading preview...
          </CardContent>
        </Card>
      ) : (
        doc && (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Secure Viewer */}
            <Card className="lg:col-span-2">
              <CardHeader className="border-b border-line pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-brand-primary" />
                    <CardTitle>Document Preview</CardTitle>
                  </div>
                  <Badge variant={doc.accessLevel === 'VIEW' ? 'default' : 'teal'}>
                    Permission: {doc.accessLevel}
                  </Badge>
                </div>
                {doc.accessLevel === 'VIEW' && (
                  <CardDescription className="mt-2 flex items-center gap-1.5 text-amber-700">
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      VIEW-only access: Download controls are disabled and direct download requests
                      are blocked by the server.
                    </span>
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="pt-5">
                {previewLoading ? (
                  <p className="py-12 text-center text-sm text-ink-secondary">Loading preview...</p>
                ) : doc.mimeType.includes('pdf') && previewUrl ? (
                  <iframe
                    title={doc.title}
                    src={`${previewUrl}#toolbar=0`}
                    className="h-[640px] w-full rounded-lg border border-line bg-canvas"
                  />
                ) : doc.mimeType.startsWith('image/') && previewUrl ? (
                  <div className="flex justify-center rounded-lg border border-line bg-canvas p-4">
                    <img
                      src={previewUrl}
                      alt={doc.title}
                      className="max-h-[600px] rounded object-contain"
                    />
                  </div>
                ) : textContent !== null ? (
                  <pre className="max-h-[600px] overflow-auto rounded-lg border border-line bg-canvas p-4 font-mono text-xs leading-relaxed text-ink-primary">
                    {textContent}
                  </pre>
                ) : (
                  <div className="rounded-xl border border-line bg-canvas p-10 text-center">
                    <FileText className="mx-auto h-10 w-10 text-ink-secondary/60" />
                    <p className="mt-3 text-sm font-semibold text-ink-primary">
                      {getFileTypeLabel(doc.mimeType, doc.originalFilename)} Document Verified
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Binary Office formats ({getFileTypeLabel(doc.mimeType, doc.originalFilename)})
                      cannot be rendered inline without external converters.
                    </p>
                    {canDownload ? (
                      <Button className="mt-4" onClick={handleDownload}>
                        <Download className="h-4 w-4" />
                        <span>Download Original File</span>
                      </Button>
                    ) : (
                      <p className="mt-3 text-xs font-medium text-amber-700">
                        Your current VIEW permission does not permit downloading this file.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Metadata Card */}
            <Card className="h-fit">
              <CardHeader>
                <CardTitle>Document Details</CardTitle>
                <CardDescription>Server-verified file metadata</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {doc.description && (
                  <div>
                    <div className="text-xs font-medium uppercase text-ink-secondary">
                      Description
                    </div>
                    <p className="mt-1 text-ink-primary">{doc.description}</p>
                  </div>
                )}
                <div>
                  <div className="text-xs font-medium uppercase text-ink-secondary">
                    Original Filename
                  </div>
                  <p className="mt-1 break-all font-medium text-ink-primary">
                    {doc.originalFilename}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs font-medium uppercase text-ink-secondary">Format</div>
                    <p className="mt-1 font-medium text-ink-primary">
                      {getFileTypeLabel(doc.mimeType, doc.originalFilename)}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium uppercase text-ink-secondary">Size</div>
                    <p className="mt-1 font-medium text-ink-primary">
                      {formatBytes(doc.fileSize)}
                    </p>
                  </div>
                </div>
                {doc.owner && (
                  <div>
                    <div className="text-xs font-medium uppercase text-ink-secondary">Owner</div>
                    <p className="mt-1 font-medium text-ink-primary">{doc.owner.name}</p>
                    <p className="text-xs text-ink-secondary">{doc.owner.email}</p>
                  </div>
                )}
                <div>
                  <div className="text-xs font-medium uppercase text-ink-secondary">Uploaded</div>
                  <p className="mt-1 text-ink-primary">{formatDateTime(doc.createdAt)}</p>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase text-ink-secondary">
                    SHA-256 Checksum
                  </div>
                  <p className="mt-1 break-all rounded-lg border border-line bg-canvas p-2.5 font-mono text-[11px] text-ink-secondary">
                    {doc.checksum}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )
      )}
    </Layout>
  );
}
