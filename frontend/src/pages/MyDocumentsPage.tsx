import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Eye,
  FileText,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes, formatDateTime, getFileTypeLabel } from '@/lib/utils';
import { DocumentItem } from '@/types';

export function MyDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ documents: DocumentItem[] }>('/documents/owned');
      setDocuments(res.data.documents);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load owned documents.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleDownload = async (doc: DocumentItem) => {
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
      setError(extractErrorMessage(err, 'Failed to download document.'));
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    if (!window.confirm(`Permanently delete "${doc.title}"? Activity history will be preserved.`)) {
      return;
    }
    setDeletingId(doc.id);
    setError(null);
    try {
      await api.delete(`/documents/${doc.id}`);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Layout
      title="My Documents"
      subtitle="Private by default — only accessible to you unless explicitly shared"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-secondary">
          {documents.length} {documents.length === 1 ? 'document' : 'documents'} stored
        </p>
        <Link to="/upload">
          <Button>
            <Upload className="h-4 w-4" />
            <span>Upload Document</span>
          </Button>
        </Link>
      </div>

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand-primary" />
            <span>Owned Documents</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-10 text-center text-sm text-ink-secondary">Loading documents...</p>
          ) : documents.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-ink-secondary/50" />
              <p className="mt-3 text-sm font-medium text-ink-primary">No documents uploaded yet</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Upload your first file to store it privately in Auvault.
              </p>
              <Link to="/upload" className="mt-4 inline-block">
                <Button>Upload Document</Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                  <tr>
                    <th className="py-3 pr-4">Document</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">Size</th>
                    <th className="py-3 pr-4">Uploaded</th>
                    <th className="py-3 pr-4">Recipients</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="transition-colors hover:bg-canvas/70">
                      <td className="py-3.5 pr-4">
                        <Link
                          to={`/documents/${doc.id}`}
                          className="font-semibold text-ink-primary hover:text-brand-primary"
                        >
                          {doc.title}
                        </Link>
                        <div className="text-xs text-ink-secondary">{doc.originalFilename}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant="neutral">
                          {getFileTypeLabel(doc.mimeType, doc.originalFilename)}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4 text-ink-secondary">
                        {formatBytes(doc.fileSize)}
                      </td>
                      <td className="py-3.5 pr-4 text-ink-secondary">
                        {formatDateTime(doc.createdAt)}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-ink-primary">
                        {doc.activeRecipientCount ?? 0} active
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={doc.sharingStatus === 'SHARED' ? 'default' : 'success'}>
                          {doc.sharingStatus === 'SHARED' ? 'Shared' : 'Private'}
                        </Badge>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link to={`/documents/${doc.id}`}>
                            <Button variant="outline" size="sm" title="Preview Document">
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(doc)}
                            title="Download Original"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          <Link to={`/documents/${doc.id}/sharing`}>
                            <Button variant="outline" size="sm" title="Manage Sharing">
                              <Share2 className="h-3.5 w-3.5" />
                              <span>Share</span>
                            </Button>
                          </Link>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={deletingId === doc.id}
                            onClick={() => handleDelete(doc)}
                            title="Delete Document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}
